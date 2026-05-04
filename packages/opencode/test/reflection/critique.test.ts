import { expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { Critique } from "../../src/reflection/critique"
import { MemoryStore } from "../../src/memory/store"

const testLayer = Layer.mergeAll(Critique.layer).pipe(
  Layer.provide(MemoryStore.layer),
)

test("Critique analyzes session with no errors", async () => {
  const report = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Critique.Service
      return yield* svc.analyze("test-session")
    }).pipe(Effect.provide(testLayer)),
  )
  expect(report.sessionId).toBe("test-session")
  expect(report.toolSuccessRate).toBeGreaterThanOrEqual(0)
})
