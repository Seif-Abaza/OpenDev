import { Effect, Layer, Context, Fiber } from "effect"
import type { PipelineStep, PipelineConfig, TaskExit } from "./types"
import { Log } from "@/util/log"

export namespace ReactivePipeline {
  const log = Log.create({ service: "reactive.pipeline" })

  export interface Interface {
    readonly create: <I, O>(steps: PipelineStep<any, any>[]) => ReactivePipeline<I, O>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/ReactivePipeline") {}

  export class ReactivePipeline<I = any, O = any> {
    constructor(
      readonly steps: PipelineStep<any, any>[],
      readonly config: PipelineConfig = { concurrency: 5, timeout: 30000 },
    ) {}

    pipe<T>(step: PipelineStep<O, T>): ReactivePipeline<I, T> {
      return new ReactivePipeline([...this.steps, step], this.config)
    }

    withConfig(config: Partial<PipelineConfig>): ReactivePipeline<I, O> {
      return new ReactivePipeline(this.steps, { ...this.config, ...config })
    }

    run(input: I): Effect.Effect<O> {
      const steps = this.steps
      return Effect.gen(function* () {
        let current: any = input

        for (const step of steps) {
          current = yield* step.execute(current).pipe(Effect.catch(() => Effect.succeed(current)))
        }

        return current as O
      })
    }

    runParallel(inputs: I[]): Effect.Effect<TaskExit<O>[]> {
      const steps = this.steps
      return Effect.scoped(
        Effect.gen(function* () {
          const results: TaskExit<O>[] = []

          for (const input of inputs) {
            const fiber = yield* Effect.forkScoped(
              Effect.gen(function* () {
                let current: any = input
                for (const step of steps) {
                  current = yield* step.execute(current).pipe(Effect.catch(() => Effect.succeed(current)))
                }
                return { kind: "success" as const, value: current as O }
              }).pipe(
                Effect.catch((error) =>
                  Effect.succeed({ kind: "error" as const, error })
                ),
              ),
            )
            const joined = yield* Fiber.join(fiber)
            results.push(joined)
          }

          return results
        }),
      )
    }
  }

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        create: <I, O>(steps: PipelineStep<any, any>[]) => new ReactivePipeline<I, O>(steps),
      }),
    ),
  )
}
