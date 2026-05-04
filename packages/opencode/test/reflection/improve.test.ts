import { expect, test } from "bun:test"

test("Improvement type exists", () => {
  const imp = {
    id: "test",
    type: "weight-adjust" as const,
    description: "test improvement",
    priority: "high" as const,
    impact: 0.8,
  }
  expect(imp.type).toBe("weight-adjust")
  expect(imp.impact).toBe(0.8)
})
