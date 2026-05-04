import { expect, test } from "bun:test"
import { Effect } from "effect"
import { Scheduler } from "../../src/reactive/scheduler"

test("Scheduler executes tasks", async () => {
  const results = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Scheduler.Service
      return yield* svc.execute([
        Effect.succeed(1),
        Effect.succeed(2),
        Effect.succeed(3),
      ])
    }).pipe(Effect.provide(Scheduler.layer)),
  )
  expect(results.length).toBe(3)
  expect(results.every((r) => r.kind === "success")).toBe(true)
})
