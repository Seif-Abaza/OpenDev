import { expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { Router } from "../../src/router/router"
import { Config } from "../../src/config/config"

const mockConfigLayer = Layer.succeed(
  Config.Service,
  Config.Service.of({
    get: () => Effect.succeed({} as any),
    getGlobal: () => Effect.succeed({} as any),
    getConsoleState: () => Effect.succeed({} as any),
    update: () => Effect.void,
    updateGlobal: () => Effect.succeed({} as any),
    invalidate: () => Effect.void,
    directories: () => Effect.succeed([]),
    waitForDependencies: () => Effect.void,
  }),
)

const testLayer = Layer.mergeAll(Router.layer).pipe(Layer.provide(mockConfigLayer))

const runWithRouter = <A>(fn: (router: Router.Interface) => Effect.Effect<A>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const router = yield* Router.Service
      return yield* fn(router)
    }).pipe(Effect.provide(testLayer)),
  )

test("Router classifies security inputs", async () => {
  const kind = await runWithRouter((router) => router.classify("find security vulnerabilities"))
  expect(kind).toBe("security")
})

test("Router classifies code inputs", async () => {
  const kind = await runWithRouter((router) => router.classify("implement a function to sort arrays"))
  expect(kind).toBe("code")
})

test("Router classifies API inputs", async () => {
  const kind = await runWithRouter((router) => router.classify("create an API endpoint for users"))
  expect(kind).toBe("api")
})

test("Router scores complexity", async () => {
  const score = await runWithRouter((router) => router.score("short input"))
  expect(score).toBeGreaterThanOrEqual(0)
  expect(score).toBeLessThanOrEqual(1)
})

test("Router selects capabilities for security", async () => {
  const decision = await runWithRouter((router) => router.select("check for security vulnerabilities"))
  expect(decision.kind).toBe("security")
  expect(decision.capabilities.length).toBeGreaterThan(0)
  expect(decision.score).toBeGreaterThanOrEqual(0)
})

test("Router selects empty capabilities for code", async () => {
  const decision = await runWithRouter((router) => router.select("write a for loop"))
  expect(decision.kind).toBe("code")
  expect(decision.capabilities).toEqual([])
})
