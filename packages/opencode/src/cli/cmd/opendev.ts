/**
 * OpenDev CLI Commands
 *
 * Commands for managing the OpenDev sovereign AI engineering platform.
 * Includes task execution, security audit, CVE query, and status monitoring.
 *
 * Runtime: Bun
 */

import { cmd } from "./cmd"
import * as prompts from "@clack/prompts"
import { UI } from "../ui"
import { Instance } from "../../project/instance"
import { OpenDevConfig } from "../../opendev/config"
import { AgentLoop } from "../../opendev/agent-loop"
import { CVEWorker } from "../../opendev/cve/worker"
import { Sandbox } from "../../opendev/sandbox"
import { MCPReadiness } from "../../opendev/mcp-readiness"
import { PoWEngine } from "../../opendev/security/pow-engine"
import { CVELearning } from "../../opendev/security/cve-learning"
import { AppFileSystem } from "../../filesystem"
import { Effect, Layer } from "effect"

// ── Top-Level Command ───────────────────────────────────────

export const OpenDevCommand = cmd({
  command: "opendev",
  describe: "OpenDev: sovereign AI engineering platform commands",
  builder: (yargs) =>
    yargs
      .command(OpenDevRunTaskCommand)
      .command(OpenDevStatusCommand)
      .command(OpenDevCveCommand)
      .command(OpenDevSandboxCommand)
      .command(OpenDevConfigCommand)
      .demandCommand(),
  async handler() {},
})

// ── `opencode opendev run-task` ──────────────────────────────

export const OpenDevRunTaskCommand = cmd({
  command: "run-task <description>",
  describe: "Execute a task through the security-chained agent loop",
  builder: (yargs) =>
    yargs
      .positional("description", {
        describe: "Task description",
        type: "string",
        demandOption: true,
      })
      .option("priority", {
        describe: "Task priority",
        type: "string",
        choices: ["critical", "high", "medium", "low"],
        default: "medium",
      })
      .option("pow", {
        describe: "Generate Proof-of-Work security report",
        type: "boolean",
        default: false,
      })
      .option("id", {
        describe: "Task ID (auto-generated if not provided)",
        type: "string",
      }),
  async handler(args) {
    const taskId = args.id ?? `task-${Date.now()}`
    const task = {
      id: taskId,
      description: args.description,
      priority: args.priority as "critical" | "high" | "medium" | "low",
    }

    prompts.intro(`OpenDev Task: ${taskId}`)
    const spinner = prompts.spinner()
    spinner.start("Executing security-chained agent loop...")

    try {
      const result = await Effect.runPromise(
        Effect.gen(function* () {
          const agentLoop = yield* AgentLoop.Service
          return yield* agentLoop.executeTask(task, { requirePoW: args.pow })
        }).pipe(Effect.provide(AgentLoop.defaultLayer.pipe(
          Layer.provide(PoWEngine.defaultLayer),
          Layer.provide(CVELearning.defaultLayer),
        ))),
      )

      spinner.stop(result.status === "COMPLETED" ? "Task completed" : `Task: ${result.status}`)

      if (result.status === "COMPLETED") {
        prompts.note(`Output: ${result.outputPath}`, "Success")
        if (result.documentationGenerated?.docMd) {
          prompts.note("Documentation generated", "DOC.md")
        }
        if (result.documentationGenerated?.howToFixMd) {
          prompts.note("Security remediation guide generated", "HowToFix.md")
        }
      } else if (result.status === "SECURITY_BLOCKED") {
        prompts.note(result.securityReport?.findings?.join("\n") ?? "No details", "Security Audit Failed")
        if (result.documentationGenerated?.howToFixMd) {
          prompts.note("Remediation guide generated", "HowToFix.md")
        }
      } else if (result.status === "MCP_FAILURE") {
        prompts.note("Required MCP tools unavailable. Check your MCP configuration.", "MCP Not Ready")
      }

      prompts.outro(`Duration: ${result.metrics.durationMs}ms | Audit iterations: ${result.metrics.auditIterations}`)
    } catch (err) {
      spinner.stop("Failed")
      UI.error(`Task execution failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  },
})

// ── `opencode opendev status` ────────────────────────────────

export const OpenDevStatusCommand = cmd({
  command: "status",
  aliases: ["st"],
  describe: "Show OpenDev system status",
  async handler() {
    await Instance.provide({
      directory: process.cwd(),
      async fn() {
        UI.empty()
        prompts.intro("OpenDev Status")

        try {
          const result = await Effect.runPromise(
            Effect.gen(function* () {
              const config = yield* OpenDevConfig.Service
              const sandbox = yield* Sandbox.Service
              const mcpReadiness = yield* MCPReadiness.Service
              const cveWorker = yield* CVEWorker.Service

              const settings = yield* config.load()
              const sandboxEntries = yield* sandbox.list()
              const isMcpReady = yield* mcpReadiness.ping
              const cveCount = yield* cveWorker.count
              const configDir = config.configDir

              return { settings, sandboxEntries, isMcpReady, cveCount, configDir }
            }).pipe(
              Effect.provide(
                Layer.mergeAll(
                  OpenDevConfig.defaultLayer,
                  Sandbox.defaultLayer,
                  MCPReadiness.defaultLayer,
                  CVEWorker.defaultLayer,
                ),
              ),
            ),
          )

          const lines = [
            `Config Directory : ${result.configDir}`,
            `Theme           : ${result.settings.theme ?? "default"}`,
            `MCP Status      : ${result.isMcpReady ? "✓ Connected" : "✗ Disconnected"}`,
            `Sandbox Entries : ${result.sandboxEntries.length}`,
            `CVE Records     : ${result.cveCount}`,
            `PoW Required    : ${result.settings.requirePoW ?? false}`,
            `CVE Sync Interval: ${result.settings.cveSyncIntervalHours ?? 6}h`,
          ]
          for (const line of lines) {
            console.log(`  ${line}`)
          }
        } catch (err) {
          UI.error(`Status check failed: ${err instanceof Error ? err.message : String(err)}`)
        }

        prompts.outro("Run `opencode opendev config` for settings")
      },
    })
  },
})

// ── `opencode opendev cve` ───────────────────────────────────

export const OpenDevCveCommand = cmd({
  command: "cve",
  describe: "query CVE vulnerability database",
  builder: (yargs) => yargs.command(CveQueryCommand).command(CveSyncCommand).demandCommand(),
  async handler() {},
})

export const CveQueryCommand = cmd({
  command: "query [severity]",
  describe: "query CVE entries by severity or keyword",
  builder: (yargs) =>
    yargs
      .positional("severity", {
        describe: "Filter by severity (NONE, LOW, MEDIUM, HIGH, CRITICAL)",
        type: "string",
        choices: ["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL"],
      })
      .option("keyword", {
        describe: "Search in description text",
        type: "string",
      })
      .option("limit", {
        describe: "Maximum results",
        type: "number",
        default: 20,
      }),
  async handler(args) {
    await Instance.provide({
      directory: process.cwd(),
      async fn() {
        prompts.intro("CVE Query")

        try {
          await Effect.runPromise(
            Effect.gen(function* () {
              const cveWorker = yield* CVEWorker.Service

              yield* cveWorker.initialize

              if (args.keyword) {
                const results = yield* cveWorker.queryByKeyword(args.keyword, args.limit)
                if (results.length === 0) {
                  console.log("  No results found for keyword:", args.keyword)
                } else {
                  for (const cve of results) {
                    const sev = cve.metrics?.baseSeverity ?? "UNKNOWN"
                    console.log(`  ${cve.id} [${sev}] ${cve.description.slice(0, 100)}...`)
                  }
                }
              } else if (args.severity) {
                const results = yield* cveWorker.queryBySeverity(args.severity, args.limit)
                if (results.length === 0) {
                  console.log(`  No ${args.severity} severity entries found`)
                } else {
                  for (const cve of results) {
                    console.log(`  ${cve.id} ${cve.description.slice(0, 100)}...`)
                  }
                }
              } else {
                const count = yield* cveWorker.count
                console.log(`  Total CVE entries: ${count}`)
              }
            }).pipe(Effect.provide(Layer.mergeAll(CVEWorker.defaultLayer, OpenDevConfig.defaultLayer))),
          )
        } catch (err) {
          UI.error(`CVE query failed: ${err instanceof Error ? err.message : String(err)}`)
        }

        prompts.outro("Done")
      },
    })
  },
})

export const CveSyncCommand = cmd({
  command: "sync",
  describe: "trigger immediate CVE database sync",
  async handler() {
    prompts.intro("CVE Sync")

    const spinner = prompts.spinner()
    spinner.start("Syncing vulnerability intelligence...")

    try {
      const result = await Effect.runPromise(
        Effect.gen(function* () {
          const cveWorker = yield* CVEWorker.Service
          yield* cveWorker.initialize
          return yield* cveWorker.syncNow
        }).pipe(Effect.provide(Layer.mergeAll(CVEWorker.defaultLayer, OpenDevConfig.defaultLayer))),
      )

      spinner.stop(`Synced: ${result.totalFetched} entries`)
      console.log(`  New: ${result.newEntries} | Updated: ${result.updatedEntries}`)
      console.log(`  Duration: ${result.durationMs}ms`)
      if (result.errors.length > 0) {
        console.log(`  Errors: ${result.errors.join(", ")}`)
      }
    } catch (err) {
      spinner.stop("Failed")
      UI.error(`CVE sync failed: ${err instanceof Error ? err.message : String(err)}`)
    }

    prompts.outro("Sync complete")
  },
})

// ── `opencode opendev sandbox` ──────────────────────────────

export const OpenDevSandboxCommand = cmd({
  command: "sandbox",
  describe: "manage the sandbox (list, clean)",
  builder: (yargs) => yargs.command(SandboxListCommand).command(SandboxCleanCommand).demandCommand(),
  async handler() {},
})

export const SandboxListCommand = cmd({
  command: "list",
  describe: "list sandbox entries",
  async handler() {
    const gates = await Effect.runPromise(
      Effect.gen(function* () {
        const sandbox = yield* Sandbox.Service
        const entries = yield* sandbox.list()
        const items = []
        for (const p of entries) {
          const gate = yield* sandbox.gateStatus(p)
          items.push({ path: p, gate })
        }
        return items
      }).pipe(
        Effect.provide(Layer.mergeAll(Sandbox.defaultLayer, OpenDevConfig.defaultLayer, AppFileSystem.defaultLayer)),
      ),
    )

    if (gates.length === 0) {
      console.log("  Sandbox is empty")
    } else {
      for (const entry of gates) {
        console.log(`  [${entry.gate}] ${entry.path}`)
      }
    }
  },
})

export const SandboxCleanCommand = cmd({
  command: "clean",
  describe: "clean committed/expired sandbox entries",
  async handler() {
    const count = await Effect.runPromise(
      Effect.gen(function* () {
        const sandbox = yield* Sandbox.Service
        return yield* sandbox.cleanup()
      }).pipe(
        Effect.provide(Layer.mergeAll(Sandbox.defaultLayer, OpenDevConfig.defaultLayer, AppFileSystem.defaultLayer)),
      ),
    )

    console.log(`  Removed ${count} sandbox entries`)
  },
})

// ── `opencode opendev config` ───────────────────────────────

export const OpenDevConfigCommand = cmd({
  command: "config",
  describe: "view or set OpenDev configuration",
  builder: (yargs) => yargs.command(ConfigShowCommand).command(ConfigSetCommand).demandCommand(),
  async handler() {},
})

export const ConfigShowCommand = cmd({
  command: "show",
  describe: "show current OpenDev settings",
  async handler() {
    const settings = await Effect.runPromise(
      Effect.gen(function* () {
        const config = yield* OpenDevConfig.Service
        return yield* config.load()
      }).pipe(Effect.provide(Layer.mergeAll(OpenDevConfig.defaultLayer, AppFileSystem.defaultLayer))),
    )

    console.log(JSON.stringify(settings, null, 2))
  },
})

export const ConfigSetCommand = cmd({
  command: "set <key> <value>",
  describe: "set a configuration value",
  builder: (yargs) =>
    yargs
      .positional("key", { describe: "Setting key", type: "string", demandOption: true })
      .positional("value", { describe: "Setting value", type: "string", demandOption: true }),
  async handler(args) {
    const key = args.key as string
    const value = args.value as string

    await Effect.runPromise(
      Effect.gen(function* () {
        const config = yield* OpenDevConfig.Service
        const settings = yield* config.load()

        if (value === "true") (settings as any)[key] = true
        else if (value === "false") (settings as any)[key] = false
        else if (!isNaN(Number(value))) (settings as any)[key] = Number(value)
        else (settings as any)[key] = value

        yield* config.save(settings)
        console.log(`  Set ${key} = ${(settings as any)[key]}`)
      }).pipe(Effect.provide(Layer.mergeAll(OpenDevConfig.defaultLayer, AppFileSystem.defaultLayer))),
    )
  },
})
