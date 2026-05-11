/**
 * OpenDev — Sovereign AI Software Engineering Platform
 *
 * Public API exports. All OpenDev modules are accessible through this index.
 *
 * Architecture:
 * - Agent Loop with security-chained orchestration
 * - Memfs sandbox with SECURITY_PASSED commit gate
 * - CVE intelligence sync from tenable.com/cve, cve.org, github.com/advisories
 * - MCP readiness checker with graceful degradation
 * - Strict ~/.config/opendev/ configuration isolation
 *
 * Runtime: Bun | Concurrency: Effect.ts Fibers | Isolation: Memfs VFS
 */

// ── Core Types ──────────────────────────────────────────────
export {
  AgentRegistry,
  SecurityAuditStatus,
  SecurityAuditResultSchema,
  SandboxGate,
  AgentLoopErrorCode,
  AgentLoopError,
  SandboxError,
  ThemeError,
  CVEEntrySchema,
} from "./types"

export type {
  AgentName,
  AgentEntry,
  AgentDescriptor,
  SecurityAuditResult,
  SecurityAuditStatus as SecurityAuditStatusType,
  SandboxGate as SandboxGateType,
  SandboxState,
  TaskSpecification,
  ExecutionOptions,
  TaskResult,
  TaskMetrics,
  TaskPriority,
  TaskStatus,
  DocumentationSet,
  MCPReadinessResult,
  CVEEntry,
  CVSSv3,
  CVEReference,
  CVEAffected,
  CVEVersion,
  CVEEnrichment,
} from "./types"

// ── Services ────────────────────────────────────────────────
export { OpenDevConfig } from "./config"
export { Sandbox } from "./sandbox"
export { MCPReadiness } from "./mcp-readiness"
export { CVEWorker } from "./cve/worker"
export { PoWEngine } from "./security/pow-engine"
export { CVELearning } from "./security/cve-learning"
export { AgentLoop } from "./agent-loop"

// ── CVE Schema ──────────────────────────────────────────────
export { CVETable, CVE_INDEXES } from "./cve/schema.sql"
