import z from "zod"

export const Phase = z.enum(["1", "2", "3", "4", "5", "complete"])
export type Phase = z.infer<typeof Phase>

export const PhaseStatus = z.enum(["pending", "active", "completed", "failed"])
export type PhaseStatus = z.infer<typeof PhaseStatus>

export const OrchestratorMode = z.enum(["plan", "build"])
export type OrchestratorMode = z.infer<typeof OrchestratorMode>

export const PhaseLabel: Record<Phase, string> = {
  "1": "Situational Analysis & Intent Extraction",
  "2": "Skill Discovery & Augmentation",
  "3": "Tool Readiness Check",
  "4": "Strategic Planning & Documentation",
  "5": "Transition to Execution",
  complete: "Complete",
}

export const PhaseAgent: Record<Phase, string> = {
  "1": "Analyzer-Agent",
  "2": "Skill_Librarian",
  "3": "System-Environment-Agent",
  "4": "Architect-Planner",
  "5": "Orchestrator-Main",
  complete: "",
}

export interface OrchestratorState {
  phase: Phase
  statuses: Record<string, PhaseStatus>
  mode: OrchestratorMode
  active: boolean
  stateReport?: string
  planPath?: string
}
