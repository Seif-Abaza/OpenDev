import { expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { Optimizer } from "../../src/learning/optimizer"
import { RewardFn } from "../../src/learning/reward"

const testLayer = Layer.mergeAll(Optimizer.layer).pipe(
  Layer.provide(RewardFn.layer),
)

test("Optimizer updates weights on success", async () => {
  const weights = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Optimizer.Service
      return yield* svc.update({ success: true, latency: 100, tokenCost: 50, route: "code", timestamp: Date.now() })
    }).pipe(Effect.provide(testLayer)),
  )
  expect(weights.code).toBeDefined()
  expect(weights.code).toBeGreaterThan(0)
})

test("Optimizer has default weights", async () => {
  const weights = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Optimizer.Service
      return yield* svc.getWeights()
    }).pipe(Effect.provide(testLayer)),
  )
  expect(weights.rule).toBe(0.5)
  expect(weights.memory).toBe(0.3)
})
