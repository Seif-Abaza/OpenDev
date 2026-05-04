import { expect, test } from "bun:test"
import { Effect } from "effect"
import { CveService } from "../../src/security/cve"

test("CveService checks known packages", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* CveService.Service
      return yield* svc.check([{ name: "lodash", version: "4.17.20" }])
    }).pipe(Effect.provide(CveService.layer)),
  )
  expect(result.length).toBeGreaterThan(0)
  expect(result[0].package).toBe("lodash")
})

test("CveService returns empty for unknown packages", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* CveService.Service
      return yield* svc.check([{ name: "unknown-pkg", version: "1.0.0" }])
    }).pipe(Effect.provide(CveService.layer)),
  )
  expect(result.length).toBe(0)
})
