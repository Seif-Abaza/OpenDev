/**
 * OpenDev Core Type Definitions
 *
 * Verbatim Agent Registry, security audit protocol, task specifications,
 * and sandbox state model — all aligned with the OpenDev architecture.
 *
 * Runtime: Bun | Concurrency: Effect.ts | Isolation: Memfs
 */

import { Schema } from "effect"
import z from "zod"

// ─────────────────────────────────────────────────────────────
// AGENT REGISTRY (Verbatim Mapping — DO NOT RENAME)
// ─────────────────────────────────────────────────────────────

export const AgentID = z.string().brand("AgentID")
export type AgentID = z.infer<typeof AgentID>

export interface AgentDescriptor {
  readonly id: string
  readonly role: string
  readonly capabilities: readonly string[]
  readonly vetoSignal?: "SECURITY_PASSED"
}

export const AgentRegistry = {
  "DeepSeek Reasoner": {
    id: "deepseek-reasoner",
    role: "Logic, Math Architect, and Code Creator",
    capabilities: ["code_generation", "logic_verification", "math_proof"],
  } as const,

  "Nemotron 3 Super Free": {
    id: "nemotron3-auditor",
    role: "Security & Bug Auditor (Veto Power)",
    capabilities: ["security_audit", "vulnerability_scan", "veto_authority"],
    vetoSignal: "SECURITY_PASSED",
  } as const,

  "MiniMax M2.5 (free)": {
    id: "minimax-orchestrator",
    role: "Strategic Orchestrator & Planner",
    capabilities: ["task_decomposition", "dependency_graph", "priority_queue"],
  } as const,

  "Llama 3.3 70B Instruct (free)": {
    id: "llama33-builder",
    role: "Senior Production Code Builder",
    capabilities: ["production_code", "refactoring", "performance_optimization"],
  } as const,

  "Elephant (free)": {
    id: "elephant-docs",
    role: "Documentation & DOC.md Expert",
    capabilities: ["doc_generation", "howto_remediation", "api_reference"],
  } as const,

  "Big Pickle": {
    id: "bigpickle-legacy",
    role: "Skill Discovery & Legacy Code Analyst",
    capabilities: ["legacy_analysis", "skill_mapping", "tech_debt_assessment"],
  } as const,

  "Gemma 3 27B (free)": {
    id: "gemma3-prompt",
    role: "Prompt Optimizer",
    capabilities: ["prompt_refinement", "context_compression", "token_efficiency"],
  } as const,

  "LFM2.5-1.2B-Thinking (free)": {
    id: "lfm25-micro",
    role: "Micro-logic Verifier",
    capabilities: ["unit_logic", "edge_case_validation", "assertion_checking"],
  } as const,
} as const

export type AgentName = keyof typeof AgentRegistry
export type AgentEntry = (typeof AgentRegistry)[AgentName]

// ─────────────────────────────────────────────────────────────
// SECURITY AUDIT PROTOCOL
// ─────────────────────────────────────────────────────────────

export const SecurityAuditStatus = {
  PASSED: "SECURITY_PASSED",
  FAILED: "SECURITY_FAILED",
} as const

export type SecurityAuditStatus = (typeof SecurityAuditStatus)[keyof typeof SecurityAuditStatus]

export interface SecurityAuditResult {
  readonly status: SecurityAuditStatus
  readonly findings: readonly string[]
  readonly remediation?: string
  readonly auditor: string
  readonly timestamp: number
}

export const SecurityAuditResultSchema = z.object({
  status: z.enum(["SECURITY_PASSED", "SECURITY_FAILED"]),
  findings: z.array(z.string()).default([]),
  remediation: z.string().optional(),
  auditor: z.literal(AgentRegistry["Nemotron 3 Super Free"].id),
  timestamp: z.number(),
})

// ─────────────────────────────────────────────────────────────
// SANDBOX STATE MODEL
// ─────────────────────────────────────────────────────────────

export const SandboxGate = {
  PENDING: "PENDING",
  PASSED: "PASSED",
  FAILED: "FAILED",
} as const
export type SandboxGate = (typeof SandboxGate)[keyof typeof SandboxGate]

export interface SandboxState {
  readonly virtualPath: string
  readonly realPath?: string
  readonly securityGate: SandboxGate
  readonly contentHash: string
}

// ─────────────────────────────────────────────────────────────
// TASK SPECIFICATION
// ─────────────────────────────────────────────────────────────

export type TaskPriority = "critical" | "high" | "medium" | "low"
export type TaskStatus = "COMPLETED" | "SECURITY_BLOCKED" | "MCP_FAILURE" | "USER_ABORT"

export interface TaskSpecification {
  readonly id: string
  readonly description: string
  readonly priority: TaskPriority
  readonly constraints?: readonly string[]
  readonly allowedTools?: ReadonlyArray<{
    name: string
    required: boolean
  }>
}

export interface ExecutionOptions {
  readonly overrideAgent?: Partial<Record<AgentName, { model: string }>>
  readonly mcpTimeoutMs?: number
  readonly sandboxRetentionHours?: number
  readonly requirePoW?: boolean
}

export interface TaskMetrics {
  readonly durationMs: number
  readonly tokensUsed: number
  readonly auditIterations: number
}

export interface DocumentationSet {
  readonly docMd: string
  readonly howToFixMd: string
}

export interface TaskResult {
  readonly taskId: string
  readonly status: TaskStatus
  readonly outputPath?: string
  readonly securityReport?: SecurityAuditResult
  readonly documentationGenerated?: DocumentationSet
  readonly metrics: TaskMetrics
}

// ─────────────────────────────────────────────────────────────
// ERROR TYPES
// ─────────────────────────────────────────────────────────────

export const AgentLoopErrorCode = {
  AUDIT_VETO: "AUDIT_VETO",
  MCP_UNAVAILABLE: "MCP_UNAVAILABLE",
  SANDBOX_FAILURE: "SANDBOX_FAILURE",
  CONFIG_ISOLATION_VIOLATION: "CONFIG_ISOLATION_VIOLATION",
  THEME_LOAD_ERROR: "THEME_LOAD_ERROR",
  CVE_SYNC_ERROR: "CVE_SYNC_ERROR",
} as const
export type AgentLoopErrorCode = (typeof AgentLoopErrorCode)[keyof typeof AgentLoopErrorCode]

export class AgentLoopError {
  readonly _tag = "AgentLoopError"
  constructor(
    readonly message: string,
    readonly code: AgentLoopErrorCode,
    readonly context?: unknown,
  ) {}
}

export class SandboxError {
  readonly _tag = "SandboxError"
  constructor(
    readonly message: string,
    readonly code: "UNAUTHORIZED_UNLOCK" | "INTEGRITY_MISMATCH" | "VFS_CORRUPT",
  ) {}
}

export class ThemeError {
  readonly _tag = "ThemeError"
  constructor(readonly message: string) {}
}

// ─────────────────────────────────────────────────────────────
// CVE TYPES
// ─────────────────────────────────────────────────────────────

export interface CVEReference {
  readonly url: string
  readonly source?: string
}

export interface CVEVersion {
  readonly version: string
  readonly status: "affected" | "unaffected" | "unknown"
}

export interface CVEAffected {
  readonly vendor: string
  readonly product: string
  readonly versions: readonly CVEVersion[]
}

export interface CVSSv3 {
  readonly baseScore: number
  readonly baseSeverity: "NONE" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  readonly vectorString: string
}

export interface CVEEnrichment {
  readonly detectionRule?: string
  readonly mitigationSteps?: readonly string[]
  readonly relatedAgents?: readonly string[]
}

export interface CVEEntry {
  readonly id: string
  readonly published: Date
  readonly modified: Date
  readonly description: string
  readonly metrics?: CVSSv3
  readonly affected?: readonly CVEAffected[]
  readonly references?: readonly CVEReference[]
  readonly enrichment?: CVEEnrichment
}

export const CVEEntrySchema = Schema.Struct({
  id: Schema.String,
  published: Schema.DateTimeUtc,
  modified: Schema.DateTimeUtc,
  description: Schema.String,
  metrics: Schema.optional(
    Schema.Struct({
      baseScore: Schema.Number,
      baseSeverity: Schema.Union([
        Schema.Literal("NONE"),
        Schema.Literal("LOW"),
        Schema.Literal("MEDIUM"),
        Schema.Literal("HIGH"),
        Schema.Literal("CRITICAL"),
      ]),
      vectorString: Schema.String,
    }),
  ),
  affected: Schema.optional(
    Schema.Array(
      Schema.Struct({
        vendor: Schema.String,
        product: Schema.String,
        versions: Schema.Array(
          Schema.Struct({
            version: Schema.String,
            status: Schema.Union([Schema.Literal("affected"), Schema.Literal("unaffected"), Schema.Literal("unknown")]),
          }),
        ),
      }),
    ),
  ),
  references: Schema.optional(
    Schema.Array(
      Schema.Struct({
        url: Schema.String,
        source: Schema.optional(Schema.String),
      }),
    ),
  ),
  enrichment: Schema.optional(
    Schema.Struct({
      detectionRule: Schema.optional(Schema.String),
      mitigationSteps: Schema.optional(Schema.Array(Schema.String)),
      relatedAgents: Schema.optional(Schema.Array(Schema.String)),
    }),
  ),
})

// ─────────────────────────────────────────────────────────────
// MCP READINESS TYPES
// ─────────────────────────────────────────────────────────────

export interface MCPReadinessResult {
  readonly ready: boolean
  readonly available: readonly string[]
  readonly missing: readonly string[]
  readonly failed: readonly string[]
  readonly details: Record<string, string>
}
