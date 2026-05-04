import { Effect, Layer, Context } from "effect"
import { Router } from "@/router/router"
import { CapabilityEngine } from "@/capability/engine"
import { CapabilityRegistry } from "@/capability/registry"
import { CapabilityLoader } from "@/capability/loader"
import { SessionProcessor } from "./processor"
import { MemoryStore } from "@/memory/store"
import { Bus } from "@/bus"
import { Log } from "@/util/log"

export namespace CapabilityIntegration {
  const log = Log.create({ service: "capability.integration" })

  export interface Interface {
    readonly process: (
      processor: SessionProcessor.Interface,
      input: string,
    ) => Effect.Effect<SessionProcessor.Handle>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CapabilityIntegration") {}

  export const layer: Layer.Layer<
    Service,
    never,
    | Router.Service
    | CapabilityEngine.Service
    | CapabilityRegistry.Service
    | CapabilityLoader.Service
    | MemoryStore.Service
    | Bus.Service
  > = Layer.effect(
    Service,
    Effect.gen(function* () {
      const router = yield* Router.Service
      const engine = yield* CapabilityEngine.Service
      const store = yield* MemoryStore.Service
      const bus = yield* Bus.Service

      return Service.of({
        process: Effect.fn("CapabilityIntegration.process")(function* (
          processor: SessionProcessor.Interface,
          input: string,
        ) {
          const decision = yield* router.select(input)
          log.info("router decision", { kind: decision.kind, score: decision.score })

          const execCtx = yield* engine.prepare(decision)
          if (execCtx.capabilities.size > 0) {
            log.info("capabilities loaded", { count: execCtx.capabilities.size })
          }

          const handle = yield* processor.create({
            assistantMessage: null as any,
            sessionID: "" as any,
            model: null as any,
          })

          return handle
        }),
      })
    }),
  )
}
