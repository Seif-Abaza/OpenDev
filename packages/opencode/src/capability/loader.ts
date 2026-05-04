import { Effect, Layer, Context, Scope } from "effect"
import { InstanceState } from "@/effect/instance-state"
import { CapabilityRegistry } from "./registry"
import type { Capability, CapabilityID, CapabilityState } from "./types"
import { Log } from "@/util/log"

export namespace CapabilityLoader {
  const log = Log.create({ service: "capability.loader" })

  type LoaderState = {
    instances: Map<CapabilityID, { instance: any; state: CapabilityState }>
  }

  export interface Interface {
    readonly load: (cap: Capability) => Effect.Effect<any>
    readonly ensure: (id: CapabilityID) => Effect.Effect<boolean>
    readonly isLoaded: (id: CapabilityID) => Effect.Effect<boolean>
    readonly unload: (id: CapabilityID) => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CapabilityLoader") {}

  export const layer: Layer.Layer<Service, never, CapabilityRegistry.Service | Scope.Scope> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const registry = yield* CapabilityRegistry.Service
      const state = yield* InstanceState.make<LoaderState>(() =>
        Effect.sync(() => ({ instances: new Map() })),
      )

      return Service.of({
        load: Effect.fn("CapabilityLoader.load")(function* (cap: Capability) {
          const s = yield* InstanceState.get(state)
          const existing = s.instances.get(cap.id)
          if (existing && existing.state === "ready") return existing.instance

          s.instances.set(cap.id, { instance: null, state: "loading" })

          return yield* Effect.scoped(
            Effect.gen(function* () {
              const instance = yield* cap.init
              s.instances.set(cap.id, { instance, state: "ready" })
              return instance
            }),
          ).pipe(
            Effect.catch((err: unknown) =>
              Effect.gen(function* () {
                log.error("capability load failed", { id: cap.id, err })
                s.instances.set(cap.id, { instance: null, state: "error" })
                return null
              }),
            ),
          )
        }),

        ensure: Effect.fn("CapabilityLoader.ensure")(function* (id: CapabilityID) {
          const cap = yield* registry.get(id)
          if (!cap) return false

          const s = yield* InstanceState.get(state)
          const existing = s.instances.get(id)
          if (existing && existing.state === "ready") return true
          if (existing && existing.state === "error") return false

          return true
        }),

        isLoaded: Effect.fn("CapabilityLoader.isLoaded")(function* (id: CapabilityID) {
          const s = yield* InstanceState.get(state)
          const existing = s.instances.get(id)
          return existing?.state === "ready"
        }),

        unload: Effect.fn("CapabilityLoader.unload")(function* (id: CapabilityID) {
          const s = yield* InstanceState.get(state)
          s.instances.delete(id)
        }),
      })
    }),
  )
}
