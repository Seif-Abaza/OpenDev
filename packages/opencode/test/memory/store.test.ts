import { expect, test } from "bun:test"
import { Effect } from "effect"
import { MemoryStore } from "../../src/memory/store"

test("MemoryStore records entries", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service
      yield* store.record({
        input_hash: "abc123",
        route: "code",
        complexity: 0.5,
        capabilities: [],
        success: 1,
      })
      const stats = yield* store.stats()
      expect(stats.total).toBe(1)
    }).pipe(Effect.provide(MemoryStore.layer)),
  )
})

test("MemoryStore queries by route", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service
      yield* store.record({ input_hash: "h1", route: "security", complexity: 0.8, capabilities: ["scan"], success: 1 })
      yield* store.record({ input_hash: "h2", route: "code", complexity: 0.3, capabilities: [], success: 0 })
      const security = yield* store.queryByRoute("security")
      expect(security.length).toBe(1)
      const code = yield* store.queryByRoute("code")
      expect(code.length).toBe(1)
    }).pipe(Effect.provide(MemoryStore.layer)),
  )
})

test("MemoryStore computes stats", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service
      yield* store.record({ input_hash: "h1", route: "code", complexity: 0.3, capabilities: [], success: 1, latency: 100 })
      yield* store.record({ input_hash: "h2", route: "code", complexity: 0.5, capabilities: [], success: 0, latency: 200 })
      const stats = yield* store.stats()
      expect(stats.total).toBe(2)
      expect(stats.successRate).toBe(0.5)
    }).pipe(Effect.provide(MemoryStore.layer)),
  )
})

test("MemoryStore prunes old entries", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service
      for (let i = 0; i < 11000; i++) {
        yield* store.record({ input_hash: `h${i}`, route: "code", complexity: 0.5, capabilities: [], success: 1 })
      }
      yield* store.prune()
      const stats = yield* store.stats()
      expect(stats.total).toBeLessThanOrEqual(10000)
    }).pipe(Effect.provide(MemoryStore.layer)),
  )
})
