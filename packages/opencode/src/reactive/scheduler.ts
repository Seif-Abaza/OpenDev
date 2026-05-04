import { Effect, Layer, Context } from "effect"
import type { TaskExit, PipelineConfig } from "./types"
import { Log } from "@/util/log"

export namespace Scheduler {
  const log = Log.create({ service: "reactive.scheduler" })

  export interface Interface {
    readonly execute: <T>(
      tasks: Effect.Effect<T>[],
      config?: Partial<PipelineConfig>,
    ) => Effect.Effect<TaskExit<T>[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/Scheduler") {}

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        execute: Effect.fn("Scheduler.execute")(function* <T>(
          tasks: Effect.Effect<T>[],
          config?: Partial<PipelineConfig>,
        ) {
          const concurrency = config?.concurrency ?? 5
          const timeout = config?.timeout ?? 30000
          const results: TaskExit<T>[] = []

          const chunks: Effect.Effect<T>[][] = []
          for (let i = 0; i < tasks.length; i += concurrency) {
            chunks.push(tasks.slice(i, i + concurrency))
          }

          for (const chunk of chunks) {
            const chunkResults = yield* Effect.all(
              chunk.map((task) =>
                Effect.raceAll([
                  Effect.gen(function* () {
                    const value = yield* task
                    return { kind: "success" as const, value }
                  }),
                  Effect.sync(() => ({ kind: "timeout" as const }) as TaskExit<T>).pipe(
                    Effect.delay(`${timeout} millis`),
                  ),
                ]),
              ),
              { concurrency },
            )
            results.push(...chunkResults)
          }

          return results
        }),
      }),
    ),
  )
}
