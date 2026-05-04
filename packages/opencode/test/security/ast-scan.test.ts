import { expect, test } from "bun:test"
import { Effect } from "effect"
import { AstScanner } from "../../src/security/ast-scan"

test("AstScanner detects eval calls", async () => {
  const findings = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* AstScanner.Service
      return yield* svc.scan('const x = eval("dangerous")', "test.ts")
    }).pipe(Effect.provide(AstScanner.layer)),
  )
  expect(findings.length).toBeGreaterThan(0)
  expect(findings.some((f) => f.kind === "eval")).toBe(true)
})

test("AstScanner detects innerHTML", async () => {
  const findings = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* AstScanner.Service
      return yield* svc.scan("el.innerHTML = '<script>alert(1)</script>'", "test.ts")
    }).pipe(Effect.provide(AstScanner.layer)),
  )
  expect(findings.length).toBeGreaterThan(0)
  expect(findings.some((f) => f.kind === "innerHTML")).toBe(true)
})

test("AstScanner returns empty for clean code", async () => {
  const findings = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* AstScanner.Service
      return yield* svc.scan("const x = 1; const y = x + 2;", "clean.ts")
    }).pipe(Effect.provide(AstScanner.layer)),
  )
  expect(findings.length).toBe(0)
})
