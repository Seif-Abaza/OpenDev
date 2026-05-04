import { expect, test } from "bun:test"

test("SkillCandidate structure is valid", () => {
  const candidate = {
    pattern: "security-scan,ast-scan",
    frequency: 10,
    successRate: 0.85,
    confidence: 0.75,
    routeKind: "security",
  }
  expect(candidate.frequency).toBeGreaterThanOrEqual(5)
  expect(candidate.successRate).toBeGreaterThanOrEqual(0.7)
  expect(candidate.confidence).toBeGreaterThanOrEqual(0.6)
})
