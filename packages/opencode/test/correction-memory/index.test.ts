import { expect, test } from "bun:test"
import { Effect } from "effect"
import { CorrectionMemory } from "../../src/correction-memory/index"

const makeEntry = (id: string, type: string, severity: string, outcome: string) => ({
  id, timestamp: new Date().toISOString(), sessionID: "ses_1",
  vulnerability: { type, severity: severity as any, location: "file.ts:1" },
  originalCode: "bad code", fixedCode: "good code",
  outcome: outcome as any, iterationCount: 1,
  fileType: ".ts", module: "src/api", fixStrategy: "fix",
})

test("CorrectionMemory records and queries by type", async () => {
  const entries = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* CorrectionMemory.Service
      yield* svc.record(makeEntry("c1", "sql_injection", "high", "success"))
      yield* svc.record(makeEntry("c2", "xss", "medium", "success"))
      return yield* svc.query({ vulnerabilityType: "sql_injection" })
    }).pipe(Effect.provide(CorrectionMemory.layer)),
  )
  expect(entries).toHaveLength(1)
  expect(entries[0].id).toBe("c1")
})

test("CorrectionMemory queries by multiple filters", async () => {
  const entries = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* CorrectionMemory.Service
      yield* svc.record(makeEntry("c1", "sql_injection", "high", "success"))
      yield* svc.record(makeEntry("c2", "sql_injection", "high", "failure"))
      return yield* svc.query({ vulnerabilityType: "sql_injection", outcome: "success" })
    }).pipe(Effect.provide(CorrectionMemory.layer)),
  )
  expect(entries).toHaveLength(1)
  expect(entries[0].id).toBe("c1")
})

test("CorrectionMemory searches by text", async () => {
  const results = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* CorrectionMemory.Service
      yield* svc.record(makeEntry("c1", "xss", "medium", "success"))
      return yield* svc.search("xss", 10)
    }).pipe(Effect.provide(CorrectionMemory.layer)),
  )
  expect(results.length).toBeGreaterThanOrEqual(1)
})

test("CorrectionMemory returns stats", async () => {
  const stats = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* CorrectionMemory.Service
      yield* svc.record(makeEntry("c1", "sql_injection", "high", "success"))
      yield* svc.record(makeEntry("c2", "xss", "medium", "failure"))
      return yield* svc.stats()
    }).pipe(Effect.provide(CorrectionMemory.layer)),
  )
  expect(stats.totalEntries).toBe(2)
  expect(stats.byType.sql_injection).toBe(1)
  expect(stats.byOutcome.success).toBe(1)
})
