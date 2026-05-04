import { expect, test } from "bun:test"
import { Effect } from "effect"
import { VectorStore } from "../../src/memory/vector"

test("VectorStore cosine similarity of identical vectors is 1", async () => {
  const svc = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* VectorStore.Service
    }).pipe(Effect.provide(VectorStore.layer)),
  )
  const sim = svc.cosineSimilarity([1, 2, 3], [1, 2, 3])
  expect(Math.abs(sim - 1)).toBeLessThan(0.001)
})

test("VectorStore cosine similarity of orthogonal vectors is 0", async () => {
  const svc = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* VectorStore.Service
    }).pipe(Effect.provide(VectorStore.layer)),
  )
  const sim = svc.cosineSimilarity([1, 0], [0, 1])
  expect(Math.abs(sim)).toBeLessThan(0.001)
})

test("VectorStore search ranks by relevance", async () => {
  const results = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* VectorStore.Service
      return yield* svc.search("security vulnerability", [
        { id: "1", text: "how to fix a security bug" },
        { id: "2", text: "how to bake a cake" },
      ])
    }).pipe(Effect.provide(VectorStore.layer)),
  )
  expect(results.length).toBeGreaterThan(0)
  expect(results[0].id).toBe("1")
})
