import { Effect, Layer, Context, Clock } from "effect"
import { VirtualFileSystem } from "./vfs"
import type { SimulationResult } from "./types"
import { Log } from "@/util/log"

export namespace SimulationRunner {
  const log = Log.create({ service: "simulation.runner" })

  export interface Interface {
    readonly run: (action: () => Effect.Effect<void>) => Effect.Effect<SimulationResult>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/SimulationRunner") {}

  export const layer: Layer.Layer<Service, never, VirtualFileSystem.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service

      return Service.of({
        run: Effect.fn("SimulationRunner.run")(function* (action: () => Effect.Effect<void>) {
          const start = yield* Clock.currentTimeMillis

          yield* vfs.reset()

          const success = yield* Effect.gen(function* () {
            yield* action()
            return true as const
          }).pipe(
            Effect.catch((err) =>
              Effect.gen(function* () {
                log.warn("simulation action failed", { err })
                return false as const
              }),
            ),
          )

          const diffs = yield* vfs.diff()
          const snapshot = yield* vfs.snapshot()
          const end = yield* Clock.currentTimeMillis

          return {
            success,
            output: snapshot.map((f) => `[${f.path}] ${f.content.length} bytes`).join("\n"),
            diffs,
            duration: end - start,
          } as SimulationResult
        }),
      })
    }),
  )
}
