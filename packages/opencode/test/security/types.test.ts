import { expect, test } from "bun:test"
import { Severity, Finding, SecurityReport } from "../../src/security/types"

test("Severity validates correctly", () => {
  expect(Severity.parse("high")).toBe("high")
  expect(() => Severity.parse("unknown")).toThrow()
})

test("Finding has correct shape", () => {
  const f = Finding.parse({
    file: "test.ts",
    message: "found issue",
    severity: "high",
    rule: "test-rule",
  })
  expect(f.file).toBe("test.ts")
  expect(f.line).toBeUndefined()
})

test("SecurityReport computes summary", () => {
  const r = SecurityReport.parse({
    findings: [
      { file: "a.ts", message: "x", severity: "critical", rule: "r1" },
      { file: "b.ts", message: "y", severity: "high", rule: "r2" },
    ],
    summary: { total: 2, critical: 1, high: 1, medium: 0, low: 0 },
  })
  expect(r.summary.total).toBe(2)
})
