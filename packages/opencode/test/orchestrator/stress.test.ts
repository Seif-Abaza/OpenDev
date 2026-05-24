import { expect, test, describe } from "bun:test"
import {
  loadState,
  persistState,
  transitionPhase,
  setOrchestratorActive,
  setOrchestratorMode,
  resetOrchestratorState,
} from "../../src/orchestrator"
import { Phase, OrchestratorMode } from "../../src/orchestrator/types"

function mockKV() {
  const store: Record<string, any> = {}
  return {
    store,
    get: (key: string, fallback?: any) => (key in store ? store[key] : fallback),
    set: (key: string, value: any) => { store[key] = value },
  }
}

function fullPipeline(failAt?: number) {
  const kv = mockKV()

  // Activate
  setOrchestratorActive(kv, true)
  expect(kv.store["orch.active"]).toBe(true)
  expect(kv.store["orch.phase"]).toBe("1")
  expect(kv.store["orch.mode"]).toBe("plan")

  // Phase 1 → Phase 2
  if (failAt === 1) return kv
  let s = transitionPhase(kv, "2", "Phase 1 complete")
  expect(s.phase).toBe("2")
  expect(s.statuses["1"]).toBe("completed")
  expect(s.statuses["2"]).toBe("active")
  s.stateReport = "State of Play: project uses Effect-TS, no blockers"
  persistState(kv, s)

  // Phase 2 → Phase 3
  if (failAt === 2) return kv
  s = transitionPhase(kv, "3", "Phase 2 complete — selected 3 skills")
  expect(s.phase).toBe("3")
  expect(s.statuses["2"]).toBe("completed")
  expect(s.statuses["3"]).toBe("active")

  // Phase 3 → Phase 4
  if (failAt === 3) return kv
  s = transitionPhase(kv, "4", "Phase 3 complete — all tools OK")
  expect(s.phase).toBe("4")
  expect(s.statuses["3"]).toBe("completed")
  expect(s.statuses["4"]).toBe("active")

  // Phase 4 → Phase 5
  if (failAt === 4) return kv
  s = transitionPhase(kv, "5", "Phase 4 complete — plan written")
  expect(s.phase).toBe("5")
  expect(s.statuses["4"]).toBe("completed")
  expect(s.statuses["5"]).toBe("active")
  s.planPath = ".opencode/plans/20260509-implementation.md"
  persistState(kv, s)

  // Phase 5 → complete (mode swap)
  if (failAt === 5) return kv
  setOrchestratorMode(kv, "build")
  expect(kv.store["orch.mode"]).toBe("build")
  expect(kv.store["orch.phase"]).toBe("complete")

  return kv
}

describe("full pipeline lifecycle", () => {
  test("completes all 5 phases successfully", () => {
    const kv = fullPipeline()
    expect(kv.store["orch.phase"]).toBe("complete")
    expect(kv.store["orch.mode"]).toBe("build")
    expect(kv.store["orch.active"]).toBe(true)
    expect(kv.store["orch.report"]).toContain("State of Play")
    expect(kv.store["orch.plan_path"]).toBe(".opencode/plans/20260509-implementation.md")
  })

  test("persists state between phase transitions", () => {
    const kv = fullPipeline()
    const state = loadState(kv)
    expect(state.statuses["1"]).toBe("completed")
    expect(state.statuses["2"]).toBe("completed")
    expect(state.statuses["3"]).toBe("completed")
    expect(state.statuses["4"]).toBe("completed")
    expect(state.statuses["5"]).toBe("completed")
    expect(state.phase).toBe("complete")
    expect(state.mode).toBe("build")
  })

  test("can recover from any phase and continue", () => {
    const kv = fullPipeline(3)
    // Should be stuck at phase 3 active
    const stuck = loadState(kv)
    expect(stuck.phase).toBe("3")

    // Recover by completing it
    transitionPhase(kv, "4", "Resumed — tool check done")
    const recovered = loadState(kv)
    expect(recovered.phase).toBe("4")
    expect(recovered.statuses["3"]).toBe("completed")
  })
})

describe("concurrent access", () => {
  test("multiple state updates interleaved", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)

    const updates = Array.from({ length: 20 }, (_, i) => {
      const phase = (i % 5) + 1
      return () => {
        const s = loadState(kv)
        s.statuses[String(phase)] = "completed"
        persistState(kv, s)
      }
    })

    updates.forEach((fn) => fn())

    const state = loadState(kv)
    expect(state.statuses["1"]).toBe("completed")
    expect(state.statuses["2"]).toBe("completed")
    expect(state.statuses["3"]).toBe("completed")
    expect(state.statuses["4"]).toBe("completed")
    expect(state.statuses["5"]).toBe("completed")
  })
})

describe("edge cases", () => {
  test("activating when already active resets to phase 1", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)
    transitionPhase(kv, "3")
    setOrchestratorActive(kv, true)

    const state = loadState(kv)
    expect(state.phase).toBe("1")
    expect(state.mode).toBe("plan")
    expect(state.active).toBe(true)
  })

  test("transition from phase 5 to complete via mode swap", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)
    transitionPhase(kv, "5")

    const before = loadState(kv)
    expect(before.phase).toBe("5")

    setOrchestratorMode(kv, "build")

    const after = loadState(kv)
    expect(after.phase).toBe("complete")
    expect(after.mode).toBe("build")
  })

  test("full reset clears everything", () => {
    const kv = fullPipeline()
    resetOrchestratorState(kv)

    const state = loadState(kv)
    expect(state.phase).toBe("1")
    expect(state.active).toBe(false)
    expect(state.mode).toBe("plan")
    expect(state.stateReport).toBeUndefined()
    expect(state.planPath).toBeUndefined()
  })

  test("mode can be toggled multiple times", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)

    setOrchestratorMode(kv, "build")
    expect(loadState(kv).mode).toBe("build")

    setOrchestratorMode(kv, "plan")
    expect(loadState(kv).mode).toBe("plan")

    setOrchestratorMode(kv, "build")
    expect(loadState(kv).mode).toBe("build")
  })

  test("statuses accumulate across transitions", () => {
    const kv = fullPipeline()
    const state = loadState(kv)
    const expected = ["1", "2", "3", "4", "5", "complete"]
    expect(Object.keys(state.statuses).sort()).toEqual(expected.sort())
  })
})

describe("Phase zod enums", () => {
  test("all phase strings are valid", () => {
    const valid = ["1", "2", "3", "4", "5", "complete"] as const
    for (const v of valid) {
      expect(Phase.parse(v)).toBe(v)
    }
  })

  test("invalid phases are rejected", () => {
    expect(() => Phase.parse("0")).toThrow()
    expect(() => Phase.parse("6")).toThrow()
    expect(() => Phase.parse("done")).toThrow()
    expect(() => Phase.parse("")).toThrow()
    expect(() => Phase.parse("phase1")).toThrow()
  })

  test("OrchestratorMode validation", () => {
    expect(OrchestratorMode.parse("plan")).toBe("plan")
    expect(OrchestratorMode.parse("build")).toBe("build")
    expect(() => OrchestratorMode.parse("deploy")).toThrow()
  })
})

describe("state-report round-trip", () => {
  test("large report preserves content", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)

    const largeReport = Array.from({ length: 100 }, (_, i) => `Line ${i + 1}: analysis detail ${i}`).join("\n")
    const s = loadState(kv)
    s.stateReport = largeReport
    persistState(kv, s)

    const loaded = loadState(kv)
    expect(loaded.stateReport).toBe(largeReport)
    expect(loaded.stateReport!.split("\n").length).toBe(100)
  })

  test("plan path round-trips correctly", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)

    const s = loadState(kv)
    s.planPath = ".opencode/plans/20260509-stress-test-plan.md"
    persistState(kv, s)

    const loaded = loadState(kv)
    expect(loaded.planPath).toBe(".opencode/plans/20260509-stress-test-plan.md")
  })
})

describe("sequential pipeline stress", () => {
  test("rapid 100 phase transitions", () => {
    const kv = mockKV()
    setOrchestratorActive(kv, true)

    // 100 transitions cycling through phases 1-5
    for (let i = 0; i < 100; i++) {
      const phase = String((i % 5) + 1) as Phase
      transitionPhase(kv, phase, `Bulk transition ${i}`)
    }

    const state = loadState(kv)
    // Last transition was i=99 → (99 % 5) + 1 = 5
    const lastPhase = String(((100 - 1) % 5) + 1) as Phase
    expect(state.phase).toBe(lastPhase)
    expect(state.statuses[lastPhase]).toBe("active")
  })

  test("100 activate/reset cycles", () => {
    const kv = mockKV()
    for (let i = 0; i < 100; i++) {
      setOrchestratorActive(kv, true)
      transitionPhase(kv, "3")
      resetOrchestratorState(kv)
    }

    const state = loadState(kv)
    // After 100 resets, should be back to default
    expect(state.phase).toBe("1")
    expect(state.active).toBe(false)
    expect(state.mode).toBe("plan")
  })
})
