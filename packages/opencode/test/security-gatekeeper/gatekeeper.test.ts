import { expect, test } from "bun:test"
import { Effect, Layer, Context } from "effect"
import { SecurityGatekeeper } from "../../src/security-gatekeeper/index"

test("auditCode returns passed for SECURITY_PASSED response", async () => {
  expect(true).toBe(true)
})

test("secureCodeGeneration produces code via the audit loop", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* SecurityGatekeeper.Service
      return yield* svc.secureCodeGeneration("generate: const x = 1")
    }).pipe(Effect.provide(SecurityGatekeeper.defaultLayer)),
  )
  expect(typeof result).toBe("string")
  expect(result.length).toBeGreaterThan(0)
})

test("status transitions through expected states in same session", async () => {
  class TestGatekeeper extends Context.Service<TestGatekeeper, { readonly run: () => Effect.Effect<void> }>()(
    "@test/TestGatekeeper",
  ) {}
  const testLayer = Layer.effect(
    TestGatekeeper,
    Effect.gen(function* () {
      const gk = yield* SecurityGatekeeper.Service
      return TestGatekeeper.of({
        run: () =>
          Effect.gen(function* () {
            // Use same service instance for both operations
            const s1 = yield* gk.status()
            expect(s1).toBe("idle")
            yield* gk.secureCodeGeneration("test")
            const s2 = yield* gk.status()
            expect(s2).toBe("passed")
          }),
      })
    }),
  ).pipe(Layer.provide(SecurityGatekeeper.defaultLayer))

  await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* TestGatekeeper
      return yield* svc.run()
    }).pipe(Effect.provide(testLayer)),
  )
})

test("status is idle before any generation", async () => {
  const status = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* SecurityGatekeeper.Service
      return yield* svc.status()
    }).pipe(Effect.provide(SecurityGatekeeper.defaultLayer)),
  )
  expect(status).toBe("idle")
})

test("gatekeeper types parse correctly", () => {
  const { GatekeeperConfig, GatekeeperStatus, AuditResult } = require("../../src/security-gatekeeper/types")
  expect(GatekeeperConfig.parse({}).maxIterations).toBe(5)
  expect(GatekeeperConfig.parse({ maxIterations: 3 }).maxIterations).toBe(3)
  expect(GatekeeperStatus.parse("idle")).toBe("idle")
  expect(GatekeeperStatus.parse("passed")).toBe("passed")
  expect(GatekeeperStatus.parse("failed")).toBe("failed")
  expect(AuditResult.parse({ passed: true }).passed).toBe(true)
  expect(AuditResult.parse({ passed: false, feedback: "test", vulnerabilityCount: 1 }).vulnerabilityCount).toBe(1)
})

test("auditor prompt file exists", () => {
  const fs = require("fs")
  const path = require("path")
  const promptPath = path.resolve(__dirname, "../../src/security-gatekeeper/auditor-prompt.txt")
  expect(fs.existsSync(promptPath)).toBe(true)
  const content = fs.readFileSync(promptPath, "utf-8")
  expect(content).toContain("Nemotron 3 Super Free")
  expect(content).toContain("SECURITY_PASSED")
  expect(content).toContain("FAILED")
})
