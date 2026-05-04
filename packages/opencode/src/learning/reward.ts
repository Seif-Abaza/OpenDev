import { Effect, Layer, Context } from "effect"
import type { RewardEvent } from "./types"
import { Log } from "@/util/log"

export namespace RewardFn {
  const log = Log.create({ service: "learning.reward" })

  export interface Interface {
    readonly compute: (event: RewardEvent) => Effect.Effect<number>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/RewardFn") {}

  const MAX_LATENCY = 60000
  const MAX_COST = 100000
  const SUCCESS_SCORE = 1.0
  const FAILURE_PENALTY = 0.5
  const LATENCY_WEIGHT = 0.2
  const COST_WEIGHT = 0.2
  const SUCCESS_WEIGHT = 0.6

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        compute: Effect.fn("RewardFn.compute")(function* (event: RewardEvent) {
          const successScore = event.success ? SUCCESS_SCORE : -FAILURE_PENALTY
          const latencyEfficiency = Math.max(0, 1 - event.latency / MAX_LATENCY)
          const costEfficiency = Math.max(0, 1 - event.tokenCost / MAX_COST)

          const reward =
            SUCCESS_WEIGHT * successScore +
            LATENCY_WEIGHT * latencyEfficiency +
            COST_WEIGHT * costEfficiency

          const clamped = Math.max(-1, Math.min(1, reward))
          return Math.round(clamped * 100) / 100
        }),
      }),
    ),
  )
}
