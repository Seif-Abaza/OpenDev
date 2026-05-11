import { expect, test } from "bun:test"
import { CorrectionEntry, CorrectionIndex, CorrectionStats } from "../../src/correction-memory/schema"

test("CorrectionEntry validates correct entry", () => {
  const entry = CorrectionEntry.parse({
    id: "corr_01J",
    timestamp: "2026-05-04T00:00:00.000Z",
    sessionID: "ses_123",
    vulnerability: { type: "sql_injection", severity: "high", location: "src/api/users.ts:42" },
    originalCode: 'db.query("SELECT * FROM users WHERE id = " + userId)',
    fixedCode: 'db.query("SELECT * FROM users WHERE id = ?", [userId])',
    outcome: "success",
    iterationCount: 2,
    fileType: ".ts",
    module: "src/api",
    fixStrategy: "parameterize_query",
  })
  expect(entry.id).toBe("corr_01J")
})

test("CorrectionEntry rejects invalid severity", () => {
  expect(() =>
    CorrectionEntry.parse({
      id: "corr_01J", timestamp: "2026-05-04T00:00:00.000Z", sessionID: "ses_123",
      vulnerability: { type: "xss", severity: "invalid" as any, location: "file.ts:1" },
      originalCode: "", fixedCode: "", outcome: "success", iterationCount: 1,
      fileType: ".ts", module: "root", fixStrategy: "escape_output",
    }),
  ).toThrow()
})

test("CorrectionStats validates correctly", () => {
  const stats = CorrectionStats.parse({
    totalEntries: 10,
    byType: { sql_injection: 5, xss: 3 },
    byOutcome: { success: 7, failure: 3 },
    avgIterations: 1.5,
  })
  expect(stats.totalEntries).toBe(10)
})

test("CorrectionIndex has all required keys", () => {
  const idx = CorrectionIndex.parse({
    byType: {}, bySeverity: {}, byModule: {}, byFileType: {}, byOutcome: {},
  })
  expect(Object.keys(idx)).toHaveLength(5)
})
