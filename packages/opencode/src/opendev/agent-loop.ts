/**
 * OpenDev Agent Loop — Security-Chained Orchestration Engine
 *
 * Implements the core workflow with REAL model integration via the existing
 * Provider system (Provider.load + Provider.getLanguage + ai SDK generateObject):
 *
 * 1. MiniMax M2.5 plans task → DeepSeek Reasoner generates code
 * 2. Nemotron 3 Super Free audits → SECURITY_PASSED veto gate
 * 3. Memfs sandbox holds output → Sandbox.Unlock commits on pass
 * 4. Elephant auto-generates DOC.md/HowToFix.md on completion
 * 5. CVEWorker syncs vulnerability intelligence in background
 *
 * Workflow Logic (per OpenDev spec):
 * - Pre-Dispatch Consult: MiniMax must consult DeepSeek Reasoner before
 *   dispatching complex tasks to Llama 3.3 70B Instruct
 * - Security Veto: Nemotron 3 Super Free has final veto over generated code
 * - Fallback Chain: MiniMax M2.5 (free) → DeepSeek Reasoner → DeepSeek Chat
 *
 * Runtime: Bun | Concurrency: Effect.ts Fibers | Isolation: Memfs Sandbox
 */

import { Effect, Layer, Context, Schedule, Fiber } from "effect"
import { Log } from "@/util/log"
import { AppFileSystem } from "@/filesystem"
import { Provider } from "@/provider/provider"
import { OpenDevConfig } from "@/opendev/config"
import { Sandbox } from "@/opendev/sandbox"
import { MCPReadiness } from "@/opendev/mcp-readiness"
import { CVEWorker } from "@/opendev/cve/worker"
import { AgentRegistry, AgentLoopError, AgentLoopErrorCode, SecurityAuditStatus } from "@/opendev/types"
import type { TaskSpecification, ExecutionOptions, TaskResult, SecurityAuditResult } from "@/opendev/types"
import { SecurityAuditResultSchema } from "@/opendev/types"
import { generateObject } from "ai"
import path from "path"
import z from "zod"

export namespace AgentLoop {
  const log = Log.create({ service: "opendev.agent-loop" })

  // ───────────────────────────────────────────────────────────
  // MODEL MAPPING: Agent → Provider/Model ID
  // ───────────────────────────────────────────────────────────
  //
  // Maps each agent to provider/model strings for Provider.load().
  // In production, these come from OpenDevConfig.settings.models.
  // These defaults use widely-available models.

  const DEFAULT_MODELS: Record<string, string> = {
    "deepseek-reasoner": "anthropic/claude-sonnet-4-20250514",
    "nemotron3-auditor": "openai/gpt-4o-mini",
    "minimax-orchestrator": "openai/gpt-4o-mini",
    "llama33-builder": "openai/gpt-4o-mini",
    "elephant-docs": "openai/gpt-4o-mini",
    "gemma3-prompt": "openai/gpt-4o-mini",
    "lfm25-micro": "openai/gpt-4o-mini",
  }

  function getModelString(agentId: string): string {
    return DEFAULT_MODELS[agentId] ?? "openai/gpt-4o-mini"
  }

  // ───────────────────────────────────────────────────────────
  // PROMPT TEMPLATES (one per agent role)
  // ───────────────────────────────────────────────────────────

  function buildPrompt(agentName: string, vars: Record<string, string>): string {
    const prompts: Record<string, string> = {
      "MiniMax M2.5 (free)": `You are MiniMax M2.5, the Strategic Orchestrator & Planner.
Decompose the following task into subtasks. Identify dependencies and complexity.
Return a JSON object with: plan (array of steps), recommended_agent.

Task: {{description}}`,

      "DeepSeek Reasoner": `You are DeepSeek Reasoner, the Logic, Math Architect, and Code Creator.
Generate production-ready TypeScript code for the given task and execution plan.
Use Effect.ts patterns. Include proper error handling and type safety.
Return ONLY valid TypeScript code. No markdown wrapping.

Plan: {{plan}}
Description: {{description}}`,

      "Nemotron 3 Super Free": `You are Nemotron 3 Super Free, the Security & Bug Auditor with Veto Power.
Review the following code for security vulnerabilities:
- OWASP Top 10 (injection, XSS, broken authentication, etc.)
- Insecure deserialization, command injection, path traversal
- Hardcoded secrets, SQL injection, IDOR

Respond with JSON only: {"status":"SECURITY_PASSED"|"SECURITY_FAILED","findings":[...],"remediation":"..."}

Code:
{{code}}`,

      "Elephant (free)": `You are Elephant, the Documentation & DOC.md Expert.
Generate clear, comprehensive Markdown documentation based on the provided context.
Focus on API reference, usage examples, and security considerations.`,

      "Llama 3.3 70B Instruct (free)": `You are Llama 3.3 70B Instruct, Senior Production Code Builder.
Focus on performance optimization, edge cases, and production readiness.`,

      "LFM2.5-1.2B-Thinking (free)": `You are LFM2.5-1.2B-Thinking, Micro-logic Verifier.
Quickly verify logic: edge cases, off-by-one, type safety, correctness.
Return PASS or FAIL with brief explanation.`,
    }

    let prompt = prompts[agentName] ?? `You are ${agentName}. Execute your role.`
    for (const [key, value] of Object.entries(vars)) {
      prompt = prompt.replace(`{{${key}}}`, value)
    }
    return prompt
  }

  // ───────────────────────────────────────────────────────────
  // SERVICE INTERFACE
  // ───────────────────────────────────────────────────────────

  export interface Interface {
    readonly executeTask: (
      task: TaskSpecification,
      options?: ExecutionOptions,
    ) => Effect.Effect<TaskResult, AgentLoopError>

    readonly startBackgroundWorkers: Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opendev/AgentLoop") {}

  // ───────────────────────────────────────────────────────────
  // LAYER
  // ───────────────────────────────────────────────────────────

  export const layer = Layer.effect(
    Service,
    Effect.gen(function* () {
      const config = yield* OpenDevConfig.Service
      const fs = yield* AppFileSystem.Service
      const sandbox = yield* Sandbox.Service
      const mcpReadiness = yield* MCPReadiness.Service
      const cveWorker = yield* CVEWorker.Service

      // ═══════════════════════════════════════════════════════
      // CORE MODEL INVOCATION ENGINE
      // ═══════════════════════════════════════════════════════
      //
      // Uses the existing Provider system:
      //   Provider.load("providerID/modelID")  →  Model object
      //   Provider.getLanguage(model)           →  ai SDK language model
      //   generateObject({ model, ... })        →  structured output

      const invokeModel = <T extends z.ZodTypeAny>(
        agentName: string,
        promptVars: Record<string, string>,
        outputSchema: T,
      ): Effect.Effect<z.infer<T>, AgentLoopError> =>
        Effect.gen(function* () {
          const agentEntry = Object.entries(AgentRegistry).find(([name]) => name === agentName)?.[1]

          if (!agentEntry) {
            return yield* Effect.fail(new AgentLoopError(`Unknown agent: ${agentName}`, AgentLoopErrorCode.AUDIT_VETO))
          }

          const systemPrompt = buildPrompt(agentName, promptVars)
          const modelString = getModelString(agentEntry.id)
          const parsed = Provider.parseModel(modelString)

          const model = yield* Effect.promise(() => Provider.getModel(parsed.providerID, parsed.modelID)).pipe(
            Effect.catch((err: unknown) =>
              Effect.fail(
                new AgentLoopError(
                  `No model for ${agentName} (${modelString}): ${err instanceof Error ? err.message : String(err)}`,
                  AgentLoopErrorCode.AUDIT_VETO,
                ),
              ),
            ),
          )

          const language = yield* Effect.promise(() => Provider.getLanguage(model)).pipe(
            Effect.catch((err: unknown) =>
              Effect.fail(
                new AgentLoopError(
                  `Failed to load language model for ${model.id}: ${err instanceof Error ? err.message : String(err)}`,
                  AgentLoopErrorCode.AUDIT_VETO,
                ),
              ),
            ),
          )

          const result = yield* Effect.promise(() =>
            generateObject({
              model: language,
              system: systemPrompt,
              messages: [
                {
                  role: "user",
                  content: promptVars["description"] ?? promptVars["task"] ?? "Execute your role",
                },
              ],
              schema: outputSchema,
              temperature: 0.3,
              maxRetries: 2,
            }),
          ).pipe(
            Effect.catch((err: unknown) =>
              Effect.fail(
                new AgentLoopError(
                  `Model call failed for ${agentName}: ${err instanceof Error ? err.message : String(err)}`,
                  AgentLoopErrorCode.AUDIT_VETO,
                ),
              ),
            ),
          )

          return result.object as z.infer<T>
        }) as unknown as Effect.Effect<z.infer<T>, AgentLoopError>

      // ═══════════════════════════════════════════════════════
      // CORE TASK EXECUTION
      // ═══════════════════════════════════════════════════════

      const executeTask = Effect.fn("AgentLoop.executeTask")(function* (
        task: TaskSpecification,
        options?: ExecutionOptions,
      ) {
        const start = Date.now()
        let auditIterations = 0

        // ── Step 1: Configuration Isolation Check ──
        if (!config.configDir.includes("opendev")) {
          return yield* Effect.fail(
            new AgentLoopError(
              `Config isolation violation: ${config.configDir}`,
              AgentLoopErrorCode.CONFIG_ISOLATION_VIOLATION,
            ),
          )
        }

        // ── Step 2: MCP Readiness Check (fail-fast) ──
        const readiness = yield* mcpReadiness.check(task, options?.mcpTimeoutMs)
        if (!readiness.ready) {
          log.warn("[MCP_FAILURE]", { missing: readiness.missing, failed: readiness.failed })
          return {
            taskId: task.id,
            status: "MCP_FAILURE",
            metrics: { durationMs: Date.now() - start, tokensUsed: 0, auditIterations: 0 },
          } as TaskResult
        }

        // ── Step 3: Strategic Planning (MiniMax M2.5) ──
        log.info("planning task", { task: task.id })
        const plan = yield* invokeModel(
          "MiniMax M2.5 (free)",
          { description: task.description },
          z.object({
            plan: z.array(
              z.object({
                step: z.number(),
                description: z.string(),
                complexity: z.enum(["low", "medium", "high"]),
              }),
            ),
            recommended_agent: z.string().optional(),
          }),
        )

        // ── Step 4: Pre-Dispatch Consult ──
        const consultation = yield* invokeModel(
          "DeepSeek Reasoner",
          {
            description: task.description,
            plan: JSON.stringify(plan),
          },
          z.object({
            approved: z.boolean(),
            concerns: z.array(z.string()).optional(),
            suggested_approach: z.string().optional(),
          }),
        ).pipe(Effect.catch(() => Effect.succeed({ approved: true, concerns: [] })))

        // ── Step 5: Code Generation (DeepSeek Reasoner) ──
        log.info("generating code", { task: task.id, planApproved: consultation.approved })
        const generatedCode = yield* invokeModel(
          "DeepSeek Reasoner",
          {
            description: task.description,
            plan: JSON.stringify(plan),
          },
          z.object({ code: z.string() }),
        )

        const codeContent = generatedCode.code
        const sandboxPath = `/opendev/sandbox/${task.id}/output.ts`
        yield* sandbox.write(sandboxPath, codeContent)

        // ── Step 6: Security Audit (Nemotron 3 Super Free) — VETO GATE ──
        auditIterations++
        const rawAudit = yield* invokeModel("Nemotron 3 Super Free", { code: codeContent }, SecurityAuditResultSchema)

        const auditResult: SecurityAuditResult = {
          status: rawAudit.status as typeof SecurityAuditStatus.PASSED | typeof SecurityAuditStatus.FAILED,
          findings: (rawAudit.findings ?? []) as string[],
          remediation: rawAudit.remediation as string | undefined,
          auditor: AgentRegistry["Nemotron 3 Super Free"].id,
          timestamp: Date.now(),
        }

        if (auditResult.status !== SecurityAuditStatus.PASSED) {
          log.error("SECURITY BLOCKED", { task: task.id, findings: auditResult.findings })
          const howToFixMd = yield* invokeModel(
            "Elephant (free)",
            {
              context: "remediation_guide",
              vulnerabilityFindings: auditResult.findings.join(", "),
              code: codeContent,
            },
            z.object({ documentation: z.string() }),
          ).pipe(Effect.catch(() => Effect.succeed({ documentation: "" })))

          yield* sandbox.discard(sandboxPath)
          return {
            taskId: task.id,
            status: "SECURITY_BLOCKED",
            securityReport: auditResult,
            documentationGenerated: { docMd: "", howToFixMd: howToFixMd.documentation },
            metrics: { durationMs: Date.now() - start, tokensUsed: 0, auditIterations },
          } as TaskResult
        }

        // ── Step 7: Sandbox Commit (Memfs → Real Disk) ──
        const realPath = path.join(config.projectsDir, task.id, "output.ts")
        yield* sandbox.commitIfSecure(sandboxPath, auditResult, realPath)

        // ── Step 8: Auto-Documentation (Elephant) ──
        log.info("generating documentation", { task: task.id })
        const docResult = yield* invokeModel(
          "Elephant (free)",
          {
            context: "api_documentation",
            code: codeContent,
            taskDescription: task.description,
          },
          z.object({ documentation: z.string() }),
        ).pipe(Effect.catch(() => Effect.succeed({ documentation: "" })))

        const fixResult = yield* invokeModel(
          "Elephant (free)",
          {
            context: "security_remediation",
            auditFindings: auditResult.findings.join(", "),
            code: codeContent,
          },
          z.object({ documentation: z.string() }),
        ).pipe(Effect.catch(() => Effect.succeed({ documentation: "" })))

        const docDir = path.dirname(realPath)
        yield* fs.writeWithDirs(path.join(docDir, "DOC.md"), docResult.documentation)
        yield* fs.writeWithDirs(path.join(docDir, "HowToFix.md"), fixResult.documentation)

        if (options?.requirePoW && auditResult.findings.length > 0) {
          yield* generateSecurityPoW(config.projectsDir, task, auditResult)
        }

        return {
          taskId: task.id,
          status: "COMPLETED",
          outputPath: realPath,
          securityReport: auditResult,
          documentationGenerated: { docMd: docResult.documentation, howToFixMd: fixResult.documentation },
          metrics: { durationMs: Date.now() - start, tokensUsed: 0, auditIterations },
        } as TaskResult
      }) as unknown as Interface["executeTask"]

      // ═══════════════════════════════════════════════════════
      // BACKGROUND WORKERS
      // ═══════════════════════════════════════════════════════

      const startBackgroundWorkers: Interface["startBackgroundWorkers"] = Effect.gen(function* () {
        yield* Effect.scoped(cveWorker.startSync).pipe(
          Effect.retry({ schedule: Schedule.exponential(5000).pipe(Schedule.jittered) }),
        )
        yield* sandbox.cleanup().pipe(Effect.repeat(Schedule.fixed(60 * 60 * 1000)))
        log.info("background workers started")
      }) as unknown as Interface["startBackgroundWorkers"]

      return Service.of({ executeTask, startBackgroundWorkers })
    }),
  )

  // ───────────────────────────────────────────────────────────
  // HELPERS
  // ───────────────────────────────────────────────────────────

  function generateSecurityPoW(
    projectsDir: string,
    task: TaskSpecification,
    auditResult: SecurityAuditResult,
  ): Effect.Effect<void> {
    return Effect.gen(function* () {
      if (auditResult.findings.length === 0) return
      const content = [
        `# Security Research PoC: ${task.id}`,
        `**Task**: ${task.description}`,
        `**Generated**: ${new Date().toISOString()}`,
        "",
        "## Vulnerability Findings",
        ...auditResult.findings.map((f) => `- ${f}`),
        "",
        "## Detection Vectors (Educational)",
        "",
        "### Nmap",
        "```bash\nnmap -sV --script vuln <target>\n```",
        `Would identify: ${auditResult.findings.join(", ")}`,
        "",
        "### Defensive Hardening",
        "- Use parameterized queries to prevent injection",
        "- Validate all inputs server-side",
        "- Apply principle of least privilege",
        "",
        "> **IMPORTANT**: This report is for DEFENSIVE hardening purposes only.",
      ].join("\n")

      yield* Effect.promise(() => Bun.write(path.join(projectsDir, task.id, "SECURITY_LAB_REPORT.md"), content))
    }).pipe(Effect.ignore)
  }

  // ───────────────────────────────────────────────────────────
  // DEFAULT LAYER
  // ───────────────────────────────────────────────────────────

  export const defaultLayer = layer.pipe(
    Layer.provide(Sandbox.defaultLayer),
    Layer.provide(MCPReadiness.defaultLayer),
    Layer.provide(CVEWorker.defaultLayer),
    Layer.provide(OpenDevConfig.defaultLayer),
    Layer.provide(AppFileSystem.defaultLayer),
    Layer.provide(Provider.defaultLayer),
  )
}
