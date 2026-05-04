import { expect, test } from "bun:test"
import { RouteKind, ComplexityScore, RouteDecision, RoutingWeights } from "../../src/router/types"

test("RouteKind validates correct values", () => {
  const valid = RouteKind.parse("code")
  expect(valid).toBe("code")
})

test("RouteKind rejects invalid values", () => {
  expect(() => RouteKind.parse("invalid")).toThrow()
})

test("ComplexityScore validates 0-1 range", () => {
  expect(ComplexityScore.parse(0.5)).toBe(0.5)
  expect(() => ComplexityScore.parse(1.5)).toThrow()
})

test("RouteDecision has correct shape", () => {
  const d = RouteDecision.parse({
    kind: "security",
    score: 0.8,
    capabilities: ["scanner"],
    confidence: 0.9,
  })
  expect(d.kind).toBe("security")
  expect(d.capabilities).toContain("scanner")
})

test("RoutingWeights enforces memory <= 0.6", () => {
  const w = RoutingWeights.parse({ rule: 0.4, memory: 0.3, semantic: 0.3 })
  expect(w.memory).toBe(0.3)
  expect(() => RoutingWeights.parse({ rule: 0.2, memory: 0.7, semantic: 0.1 })).toThrow()
})
