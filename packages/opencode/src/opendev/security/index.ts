/**
 * OpenDev Security Module — PoW Validation Engine & CVE Learning
 *
 * Provides:
 * - PoWEngine: SECURITY_LAB_REPORT generation with Kali tool methodology
 * - CVELearning: Background CVE sync + pattern matching on generated code
 *
 * Runtime: Bun | Concurrency: Effect.ts | Isolation: Memfs Sandbox
 */

export { PoWEngine } from "./pow-engine"
export { CVELearning } from "./cve-learning"
export type { PoWInput, KaliTool, AttackVector, Countermeasure, VerificationStep, SecurityLabReport } from "./pow-engine"
export type { ScanContext, CVEPattern } from "./cve-learning"
