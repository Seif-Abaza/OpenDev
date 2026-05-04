import { expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { SimulationRunner } from "../../src/simulation/runner"
import { VirtualFileSystem } from "../../src/simulation/vfs"

const testLayer = Layer.mergeAll(SimulationRunner.layer).pipe(
  Layer.provide(VirtualFileSystem.layer),
)

test("SimulationRunner runs action successfully", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* SimulationRunner.Service
      return yield* svc.run(() => Effect.succeed(undefined))
    }).pipe(Effect.provide(testLayer)),
  )
  expect(result.success).toBe(true)
})

test("SimulationRunner handles action failure gracefully", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* SimulationRunner.Service
      return yield* svc.run(() => Effect.fail(new Error("fail")))
    }).pipe(Effect.provide(testLayer)),
  )
  expect(result.success).toBe(false)
})
