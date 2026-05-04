import { Effect, Layer, Context } from "effect"
import { InstanceState } from "@/effect/instance-state"
import type { Capability, CapabilityID } from "./types"
import type { RouteKind } from "@/router/types"
import { Log } from "@/util/log"

export namespace CapabilityRegistry {
  const log = Log.create({ service: "capability.registry" })

  type State = {
    capabilities: Map<CapabilityID, Capability>
  }

  export interface Interface {
    readonly register: (cap: Capability) => Effect.Effect<void>
    readonly get: (id: CapabilityID) => Effect.Effect<Capability | undefined>
    readonly all: () => Effect.Effect<Capability[]>
    readonly forRoute: (kind: RouteKind) => Effect.Effect<Capability[]>
    readonly remove: (id: CapabilityID) => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CapabilityRegistry") {}

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const state = yield* InstanceState.make<State>(() =>
        Effect.sync(() => ({ capabilities: new Map() })),
      )

      return Service.of({
        register: Effect.fn("CapabilityRegistry.register")(function* (cap: Capability) {
          const s = yield* InstanceState.get(state)
          s.capabilities.set(cap.id, cap)
          log.info("registered capability", { id: cap.id, name: cap.name })
        }),

        get: Effect.fn("CapabilityRegistry.get")(function* (id: CapabilityID) {
          const s = yield* InstanceState.get(state)
          return s.capabilities.get(id)
        }),

        all: Effect.fn("CapabilityRegistry.all")(function* () {
          const s = yield* InstanceState.get(state)
          return Array.from(s.capabilities.values())
        }),

        forRoute: Effect.fn("CapabilityRegistry.forRoute")(function* (kind: RouteKind) {
          const s = yield* InstanceState.get(state)
          return Array.from(s.capabilities.values()).filter((c) => c.routeKinds.includes(kind))
        }),

        remove: Effect.fn("CapabilityRegistry.remove")(function* (id: CapabilityID) {
          const s = yield* InstanceState.get(state)
          s.capabilities.delete(id)
        }),
      })
    }),
  )
}
