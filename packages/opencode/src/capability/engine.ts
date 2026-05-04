import { Effect, Layer, Context } from "effect"
import { CapabilityRegistry } from "./registry"
import { CapabilityLoader } from "./loader"
import type { CapabilityID } from "./types"
import type { RouteDecision } from "@/router/types"
import { Log } from "@/util/log"

export type ExecutionContext = {
  readonly capabilities: Map<CapabilityID, any>
}

export namespace CapabilityEngine {
  const log = Log.create({ service: "capability.engine" })

  export interface Interface {
    readonly prepare: (decision: RouteDecision) => Effect.Effect<ExecutionContext>
    readonly execute: <T>(capId: CapabilityID) => Effect.Effect<T | undefined>
    readonly dispose: (capId: CapabilityID) => Effect.Effect<void>
    readonly disposeAll: () => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CapabilityEngine") {}

  export const layer: Layer.Layer<Service, never, CapabilityRegistry.Service | CapabilityLoader.Service> =
    Layer.effect(
      Service,
      Effect.gen(function* () {
        const registry = yield* CapabilityRegistry.Service
        const loader = yield* CapabilityLoader.Service

        return Service.of({
          prepare: Effect.fn("CapabilityEngine.prepare")(function* (decision: RouteDecision) {
            const caps = new Map<CapabilityID, any>()

            for (const capId of decision.capabilities) {
              const resolvedId = capId as CapabilityID
              const cap = yield* registry.get(resolvedId)
              if (!cap) {
                log.warn("capability not found", { id: capId })
                continue
              }

              const result = yield* loader.load(cap).pipe(
                Effect.catch((err: unknown) =>
                  Effect.sync(() => {
                    log.error("capability prepare failed", { id: capId, err })
                    return null
                  }),
                ),
              )

              caps.set(cap.id, result)
            }

            return { capabilities: caps } as ExecutionContext
          }),

          execute: <T>(capId: CapabilityID): Effect.Effect<T | undefined> =>
            Effect.gen(function* () {
              const cap = yield* registry.get(capId)
              if (!cap) return undefined as T | undefined

              const loaded = yield* loader.isLoaded(capId)
              if (!loaded) return undefined as T | undefined

              return undefined as T
            }),

          dispose: Effect.fn("CapabilityEngine.dispose")(function* (capId: CapabilityID) {
            yield* loader.unload(capId)
          }),

          disposeAll: Effect.fn("CapabilityEngine.disposeAll")(function* () {
            yield* Effect.sync(() => log.info("disposing all capabilities"))
          }),
        })
      }),
    )
}
