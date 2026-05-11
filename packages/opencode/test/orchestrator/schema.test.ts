import { expect, test } from "bun:test"
import { Phase, PhaseStatus, OrchestratorMode } from "../../src/orchestrator/types"

test("Phase validates all phase values", () => {
  expect(Phase.parse("1")).toBe("1")
  expect(Phase.parse("5")).toBe("5")
  expect(Phase.parse("complete")).toBe("complete")
  expect(() => Phase.parse("0")).toThrow()
  expect(() => Phase.parse("6")).toThrow()
})

test("PhaseStatus validates all status values", () => {
  expect(PhaseStatus.parse("pending")).toBe("pending")
  expect(PhaseStatus.parse("active")).toBe("active")
  expect(PhaseStatus.parse("completed")).toBe("completed")
  expect(PhaseStatus.parse("failed")).toBe("failed")
  expect(() => PhaseStatus.parse("done")).toThrow()
})

test("OrchestratorMode validates mode values", () => {
  expect(OrchestratorMode.parse("plan")).toBe("plan")
  expect(OrchestratorMode.parse("build")).toBe("build")
  expect(() => OrchestratorMode.parse("deploy")).toThrow()
})

test("PhaseLabel maps all phases", () => {
  const { PhaseLabel } = require("../../src/orchestrator/types")
  expect(PhaseLabel["1"]).toContain("Situational Analysis")
  expect(PhaseLabel["2"]).toContain("Skill Discovery")
  expect(PhaseLabel["3"]).toContain("Tool Readiness")
  expect(PhaseLabel["4"]).toContain("Strategic Planning")
  expect(PhaseLabel["5"]).toContain("Transition")
  expect(PhaseLabel["complete"]).toBe("Complete")
})

test("PhaseAgent maps all phases", () => {
  const { PhaseAgent } = require("../../src/orchestrator/types")
  expect(PhaseAgent["1"]).toContain("Analyzer")
  expect(PhaseAgent["2"]).toContain("Skill-Librarian")
  expect(PhaseAgent["3"]).toContain("System-Environment")
  expect(PhaseAgent["4"]).toContain("Architect-Planner")
  expect(PhaseAgent["5"]).toContain("Orchestrator-Main")
  expect(PhaseAgent["complete"]).toBe("")
})
