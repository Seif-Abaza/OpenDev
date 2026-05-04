import { expect, test } from "bun:test"
import { Effect } from "effect"
import { OpenApiInfer } from "../../src/api-intel/openapi-infer"

test("OpenApiInfer creates spec from endpoints", async () => {
  const spec = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* OpenApiInfer.Service
      return yield* svc.infer([{ method: "GET", path: "/users" }])
    }).pipe(Effect.provide(OpenApiInfer.layer)),
  )
  expect(spec.openapi).toBe("3.0.0")
  expect(spec.paths["/users"]).toBeDefined()
})
