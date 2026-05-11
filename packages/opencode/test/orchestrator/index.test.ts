import { expect, test, describe } from "bun:test"
import {
  loadState,
  persistState,
  transitionPhase,
  setOrchestratorActive,
  setOrchestratorMode,
  resetOrchestratorState,
} from "../../src/orchestrator"

function mockKV(): { get: (key: string, fallback?: any) => any; set: (key: string, value: any) => void; store: Record<string, any> } {
  const store: Record<string, any> = {}
  return {
    store,
    get: (key: string, fallback?: any) => (key in store ? store[key] : fallback),
    set: (key: string, value: any) => { store[key] = value },
  }
}

describe("loadState", () => {
  test("returns default state when KV is empty", () => {
    const kv = mockKV()
    const state = loadState(kv)
    expect(state.phase).toBe("1")
    expect(state.statuses).toEqual({})
    expect(state.mode).toBe("plan")
    expect(state.active).toBe(false)
  })

  test("loads persisted state", () => {
    const kv = mockKV()
    kv.set("orch.phase", "3")
    kv.set("orch.mode", "build")
    kv.set("orch.active", true)
    kv.set("orch.status", { "1": "completed", "2": "completed", "3": "active" })
    kv.set("orch.report", "Test report")
    kv.set("orch.plan_path", "/tmp/plan.md")

    const state = loadState(kv)
    expect(state.phase).toBe("3")
    expect(state.mode).toBe("build")
    expect(state.active).toBe(true)
    expect(state.statuses["1"]).toBe("completed")
    expect(state.stateReport).toBe("Test report")
    expect(state.planPath).toBe("/tmp/plan.md")
  })
})

describe("persistState", () => {
  test("writes all state fields to KV", () => {
    const kv = mockKV()
    persistState(kv, {
      phase: "2",
      statuses: { "1": "completed", "2": "active" },
      mode: "plan",
      active: true,
      stateReport: "Analysis complete",
      planPath: undefined,
    })
    expect(kv.store["orch.phase"]).toBe("2")
    expect(kv.store["orch.mode"]).toBe("plan")
    expect(kv.store["orch.active"]).toBe(true)
    expect(kv.store["orch.status"]).toEqual({ "1": "completed", "2": "active" })
    expect(kv.store["orch.report"]).toBe("Analysis complete")
  })
})

describe("transitionPhase", () => {
  test("advances phase with status update", () => {
    const kv = mockKV()
    kv.set("orch.active", true)
    kv.set("orch.phase", "1")
    kv.set("orch.status", { "1": "active" })

    const state = transitionPhase(kv, "2", "Moving to skill discovery")
    expect(state.phase).toBe("2")
    expect(state.statuses["1"]).toBe("completed")
    expect(state.statuses["2"]).toBe("active")
  })

  test("advances phase without explicit status", () => {
    const kv = mockKV()
    kv.set("orch.active", true)
    kv.set("orch.phase", "2")
    kv.set("orch.status", { "1": "completed", "2": "active" })

    const state = transitionPhase(kv, "3")
    expect(state.phase).toBe("3")
    expect(state.statuses["3"]).toBe("active")
  })
})

describe("setOrchestratorActive", () => {
  test("activates and initializes phase 1", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)
    expect(kv.store["orch.active"]).toBe(true)
    expect(kv.store["orch.phase"]).toBe("1")
    expect(kv.store["orch.mode"]).toBe("plan")
  })

  test("deactivates without changing phase", () => {
    const kv = mockKV()
    kv.set("orch.phase", "3")
    kv.set("orch.active", true)
    setOrchestratorActive(kv, false)
    expect(kv.store["orch.active"]).toBe(false)
  })
})

describe("setOrchestratorMode", () => {
  test("switches to build mode", () => {
    const kv = mockKV()
    setOrchestratorMode(kv, "build")
    expect(kv.store["orch.mode"]).toBe("build")
  })
})

describe("resetOrchestratorState", () => {
  test("clears all KV entries", () => {
    const kv = mockKV()
    kv.set("orch.phase", "5")
    kv.set("orch.active", true)
    kv.set("orch.mode", "build")
    kv.set("orch.report", "test")
    kv.set("orch.plan_path", "/tmp/plan.md")

    resetOrchestratorState(kv)
    expect(kv.store["orch.phase"]).toBe("1")
    expect(kv.store["orch.active"]).toBe(false)
    expect(kv.store["orch.mode"]).toBe("plan")
    expect(kv.store["orch.report"]).toBeUndefined()
    expect(kv.store["orch.plan_path"]).toBeUndefined()
  })
})
