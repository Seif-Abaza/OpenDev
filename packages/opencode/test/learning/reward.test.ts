import { expect, test } from "bun:test"
import { Effect } from "effect"
import { RewardFn } from "../../src/learning/reward"

test("RewardFn gives positive reward for fast success", async () => {
  const reward = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* RewardFn.Service
      return yield* svc.compute({ success: true, latency: 100, tokenCost: 100, route: "code", timestamp: Date.now() })
    }).pipe(Effect.provide(RewardFn.layer)),
  )
  expect(reward).toBeGreaterThan(0)
})

test("RewardFn gives negative reward for failure", async () => {
  const reward = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* RewardFn.Service
      return yield* svc.compute({ success: false, latency: 50000, tokenCost: 50000, route: "code", timestamp: Date.now() })
    }).pipe(Effect.provide(RewardFn.layer)),
  )
  expect(reward).toBeLessThan(0)
})
