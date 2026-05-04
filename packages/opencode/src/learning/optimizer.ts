import { Effect, Layer, Context } from "effect"
import { RewardFn } from "./reward"
import type { RewardEvent } from "./types"
import { Log } from "@/util/log"

export namespace Optimizer {
  const log = Log.create({ service: "learning.optimizer" })

  export interface Interface {
    readonly update: (event: RewardEvent) => Effect.Effect<Record<string, number>>
    readonly getWeights: () => Effect.Effect<Record<string, number>>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/Optimizer") {}

  const LEARNING_RATE = 0.1
  const DECAY_FACTOR = 0.95

  export const defaultWeights: Record<string, number> = {
    rule: 0.5,
    memory: 0.3,
    semantic: 0.2,
    code: 1.0,
    analysis: 0.8,
    security: 0.9,
    api: 0.7,
    simulation: 0.5,
  }

  export const layer: Layer.Layer<Service, never, RewardFn.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const rewardFn = yield* RewardFn.Service
      const weights = { ...defaultWeights }
      let updateCount = 0

      return Service.of({
        update: Effect.fn("Optimizer.update")(function* (event: RewardEvent) {
          const reward = yield* rewardFn.compute(event)
          updateCount++

          const routeWeight = weights[event.route] ?? 0.5
          weights[event.route] = Math.max(0, Math.min(1,
            routeWeight + LEARNING_RATE * reward * (1 - routeWeight),
          ))

          weights.rule = weights.rule * DECAY_FACTOR + LEARNING_RATE * (1 - DECAY_FACTOR) * (reward + 1) / 2

          if (updateCount % 10 === 0) {
            log.info("weights updated", { weights, updateCount })
          }

          return { ...weights }
        }),

        getWeights: Effect.fn("Optimizer.getWeights")(function* () {
          return { ...weights }
        }),
      })
    }),
  )
}
