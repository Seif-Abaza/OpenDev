import { expect, test } from "bun:test"
import { KEYS } from "../../src/orchestrator"
import { Phase, PhaseStatus } from "../../src/orchestrator/types"

test("KEYS are correctly structured", () => {
  expect(KEYS.PHASE).toBe("orch.phase")
  expect(KEYS.STATUS).toBe("orch.status")
  expect(KEYS.MODE).toBe("orch.mode")
  expect(KEYS.ACTIVE).toBe("orch.active")
  expect(KEYS.REPORT).toBe("orch.report")
  expect(KEYS.PLAN_PATH).toBe("orch.plan_path")
})

test("Phase.parse accepts all phase values", () => {
  const phases = ["1", "2", "3", "4", "5", "complete"] as const
  for (const p of phases) {
    expect(Phase.parse(p)).toBe(p)
  }
})

test("PhaseStatus.parse accepts all status values", () => {
  const statuses = ["pending", "active", "completed", "failed"] as const
  for (const s of statuses) {
    expect(PhaseStatus.parse(s)).toBe(s)
  }
})

test("PhaseLabel and PhaseAgent exports are defined", () => {
  const mod = require("../../src/orchestrator/types")
  expect(mod.PhaseLabel["1"]).toBeTruthy()
  expect(mod.PhaseLabel["2"]).toBeTruthy()
  expect(mod.PhaseLabel["3"]).toBeTruthy()
  expect(mod.PhaseLabel["4"]).toBeTruthy()
  expect(mod.PhaseLabel["5"]).toBeTruthy()
  expect(mod.PhaseLabel["complete"]).toBe("Complete")
  expect(mod.PhaseAgent["1"]).toContain("Analyzer")
  expect(mod.PhaseAgent["5"]).toContain("Orchestrator-Main")
  expect(mod.PhaseAgent["complete"]).toBe("")
})
