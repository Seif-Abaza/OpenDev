import { expect, test } from "bun:test"
import { Effect } from "effect"
import { ReactivePipeline } from "../../src/reactive/pipeline"

test("Pipeline runs single step", async () => {
  const svc = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* ReactivePipeline.Service
    }).pipe(Effect.provide(ReactivePipeline.layer)),
  )
  const pipeline = svc.create<number, number>([
    { name: "double", execute: (n: number) => Effect.succeed(n * 2) },
  ])
  const result = await Effect.runPromise(pipeline.run(5))
  expect(result).toBe(10)
})

test("Pipeline chains multiple steps", async () => {
  const svc = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* ReactivePipeline.Service
    }).pipe(Effect.provide(ReactivePipeline.layer)),
  )
  const pipeline = svc.create<number, string>([
    { name: "double", execute: (n: number) => Effect.succeed(n * 2) },
    { name: "toString", execute: (n: number) => Effect.succeed(String(n)) },
  ])
  const result = await Effect.runPromise(pipeline.run(5))
  expect(result).toBe("10")
})

test("Pipeline pipe method chains steps", async () => {
  const svc = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* ReactivePipeline.Service
    }).pipe(Effect.provide(ReactivePipeline.layer)),
  )
  const pipeline = svc
    .create<number, number>([{ name: "add1", execute: (n: number) => Effect.succeed(n + 1) }])
    .pipe({ name: "add2", execute: (n: number) => Effect.succeed(n + 2) })
  const result = await Effect.runPromise(pipeline.run(0))
  expect(result).toBe(3)
})
