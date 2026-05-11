import { Effect } from "effect"
import { Phase, PhaseStatus, type OrchestratorMode, type OrchestratorState } from "./types"

const KV_PREFIX = "orch."

const KEYS = {
  PHASE: KV_PREFIX + "phase",
  STATUS: KV_PREFIX + "status",
  MODE: KV_PREFIX + "mode",
  ACTIVE: KV_PREFIX + "active",
  REPORT: KV_PREFIX + "report",
  PLAN_PATH: KV_PREFIX + "plan_path",
} as const

export function loadState(kv: { get: (key: string, fallback?: any) => any }): OrchestratorState {
  return {
    phase: kv.get(KEYS.PHASE, "1") as Phase,
    statuses: kv.get(KEYS.STATUS, {}) as Record<string, PhaseStatus>,
    mode: kv.get(KEYS.MODE, "plan") as OrchestratorMode,
    active: kv.get(KEYS.ACTIVE, false) as boolean,
    stateReport: kv.get(KEYS.REPORT, undefined) as string | undefined,
    planPath: kv.get(KEYS.PLAN_PATH, undefined) as string | undefined,
  }
}

export function persistState(kv: { set: (key: string, value: any) => void }, state: OrchestratorState): void {
  kv.set(KEYS.PHASE, state.phase)
  kv.set(KEYS.STATUS, state.statuses)
  kv.set(KEYS.MODE, state.mode)
  kv.set(KEYS.ACTIVE, state.active)
  if (state.stateReport) kv.set(KEYS.REPORT, state.stateReport)
  if (state.planPath) kv.set(KEYS.PLAN_PATH, state.planPath)
}

export function transitionPhase(
  kv: { get: (key: string, fallback?: any) => any; set: (key: string, value: any) => void },
  nextPhase: Phase,
  statusUpdate?: string,
): OrchestratorState {
  const state = loadState(kv)
  state.phase = nextPhase
  if (statusUpdate) {
    const prevPhase = String(Number(nextPhase) - 1)
    state.statuses = {
      ...state.statuses,
      ...(prevPhase !== "0" ? { [prevPhase]: "completed" } : {}),
      [nextPhase]: "active",
    }
  } else {
    state.statuses = { ...state.statuses, [nextPhase]: "active" }
  }
  persistState(kv, state)
  return state
}

export function setOrchestratorActive(
  kv: { get: (key: string, fallback?: any) => any; set: (key: string, value: any) => void },
  active: boolean,
): void {
  const state = loadState(kv)
  state.active = active
  if (active) {
    state.phase = "1"
    state.statuses = { "1": "active" }
    state.mode = "plan"
  }
  persistState(kv, state)
}

export function setOrchestratorMode(
  kv: { get: (key: string, fallback?: any) => any; set: (key: string, value: any) => void },
  mode: OrchestratorMode,
): void {
  const state = loadState(kv)
  state.mode = mode
  if (mode === "build") {
    state.phase = "complete"
    state.statuses = { ...state.statuses, "5": "completed" as const, complete: "completed" as const }
  }
  persistState(kv, state)
}

export function resetOrchestratorState(kv: { get: (key: string, fallback?: any) => any; set: (key: string, value: any) => void }): void {
  kv.set(KEYS.PHASE, "1")
  kv.set(KEYS.STATUS, {})
  kv.set(KEYS.MODE, "plan")
  kv.set(KEYS.ACTIVE, false)
  kv.set(KEYS.REPORT, undefined)
  kv.set(KEYS.PLAN_PATH, undefined)
}

export { KEYS }
