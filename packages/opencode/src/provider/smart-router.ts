import { Effect, Layer, Context } from "effect"
import { Provider } from "./provider"
import { MemoryStore } from "@/memory/store"
import type { ComplexityScore } from "@/router/types"
import { Log } from "@/util/log"

export namespace ProviderRouter {
  const log = Log.create({ service: "provider.smart-router" })

  export interface Interface {
    readonly selectModel: (criteria: {
      complexity: ComplexityScore
      preferredProvider?: string
    }) => Effect.Effect<{ providerID: string; modelID: string }>
    readonly rankByCost: (models: { providerID: string; modelID: string; cost: number }[]) => Effect.Effect<{ providerID: string; modelID: string }[]>
    readonly rankByLatency: (models: { providerID: string; modelID: string }[]) => Effect.Effect<{ providerID: string; modelID: string }[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/ProviderRouter") {}

  const FAST_MODELS = [
    { providerID: "anthropic", modelID: "claude-sonnet-4-20250514" },
    { providerID: "openai", modelID: "gpt-4o-mini" },
    { providerID: "google", modelID: "gemini-2.0-flash" },
  ]

  const POWERFUL_MODELS = [
    { providerID: "anthropic", modelID: "claude-sonnet-4-20250514" },
    { providerID: "openai", modelID: "gpt-4o" },
    { providerID: "google", modelID: "gemini-2.5-pro-preview-03-25" },
  ]

  const CHEAP_MODELS = [
    { providerID: "anthropic", modelID: "claude-sonnet-4-20250514" },
    { providerID: "openai", modelID: "gpt-4o-mini" },
    { providerID: "google", modelID: "gemini-2.0-flash" },
  ]

  export const layer: Layer.Layer<Service, never, Provider.Service | MemoryStore.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service

      return Service.of({
        selectModel: Effect.fn("ProviderRouter.selectModel")(function* ({ complexity }) {
          if (complexity < 0.3) {
            return CHEAP_MODELS[0]
          }
          if (complexity < 0.6) {
            return FAST_MODELS[0]
          }
          return POWERFUL_MODELS[0]
        }),

        rankByCost: Effect.fn("ProviderRouter.rankByCost")(function* (models) {
          return [...models].sort((a, b) => a.cost - b.cost).map(({ providerID, modelID }) => ({ providerID, modelID }))
        }),

        rankByLatency: Effect.fn("ProviderRouter.rankByLatency")(function* (models) {
          return [...models].map(({ providerID, modelID }) => ({ providerID, modelID }))
        }),
      })
    }),
  )
}
