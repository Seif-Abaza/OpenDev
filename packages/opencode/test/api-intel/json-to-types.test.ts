import { expect, test } from "bun:test"
import { Effect } from "effect"
import { JsonToTypes } from "../../src/api-intel/json-to-types"

test("JsonToTypes converts simple JSON to type", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* JsonToTypes.Service
      return yield* svc.convert('{"name": "test", "age": 25}', "User")
    }).pipe(Effect.provide(JsonToTypes.layer)),
  )
  expect(result).toContain("type User")
  expect(result).toContain("name")
  expect(result).toContain("string")
})

test("JsonToTypes handles nested objects", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* JsonToTypes.Service
      return yield* svc.convert('{"user": {"name": "test", "active": true}}', "Response")
    }).pipe(Effect.provide(JsonToTypes.layer)),
  )
  expect(result).toContain("type Response")
  expect(result).toContain("boolean")
})

test("JsonToTypes rejects invalid JSON", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* JsonToTypes.Service
      return yield* svc.convert("not json", "Bad").pipe(Effect.catch(() => Effect.succeed("error")))
    }).pipe(Effect.provide(JsonToTypes.layer)),
  ).catch(() => "error")
  expect(result).toBe("error")
})
