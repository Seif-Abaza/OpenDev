import { expect, test, describe } from "bun:test"
import { Effect, Layer, Context } from "effect"
import { MCPReadiness } from "../../src/opendev/mcp-readiness"
import { OpenDevConfig } from "../../src/opendev/config"
import { AppFileSystem } from "../../src/filesystem"

// ── Mock MCP Service ────────────────────────────────────────
// The real MCP.Service requires Instance context. For unit tests,
// we provide a mock that returns empty status (no connected servers).

export namespace MockMCP {
  export type Status = { status: string; error?: string }

  export interface Interface {
    readonly status: () => Effect.Effect<Record<string, Status>>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/MCP") {}

  export const layer = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        status: () => Effect.succeed({}),
      }),
    ),
  )
}

// ── Test Layer (compose mock MCP with real MCPReadiness + deps) ──

const testLayer = MCPReadiness.layer.pipe(Layer.provide(MockMCP.layer), Layer.provide(OpenDevConfig.defaultLayer))

describe("MCPReadiness", () => {
  test("returns ready when no tools required", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const mcp = yield* MCPReadiness.Service
        const result = yield* mcp.check({
          id: "test-1",
          description: "Pure code gen task",
          priority: "medium",
          allowedTools: [],
        })
        expect(result.ready).toBe(true)
        expect(result.available).toEqual([])
        expect(result.missing).toEqual([])
      }).pipe(Effect.provide(testLayer)),
    )
  })

  test("returns ready when allowedTools undefined", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const mcp = yield* MCPReadiness.Service
        const result = yield* mcp.check({
          id: "test-2",
          description: "No MCP needed",
          priority: "low",
        })
        expect(result.ready).toBe(true)
      }).pipe(Effect.provide(testLayer)),
    )
  })

  test("reports tools as missing when no MCP servers connected", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const mcp = yield* MCPReadiness.Service
        const result = yield* mcp.check({
          id: "test-3",
          description: "MCP-required task",
          priority: "high",
          allowedTools: [{ name: "playwright", required: true }],
        })
        expect(result.ready).toBe(false)
        expect(result.missing).toContain("playwright")
      }).pipe(Effect.provide(testLayer)),
    )
  })

  test("proceeds with optional tools missing", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const mcp = yield* MCPReadiness.Service
        const result = yield* mcp.check({
          id: "test-4",
          description: "Optional MCP task",
          priority: "medium",
          allowedTools: [{ name: "websearch", required: false }],
        })
        expect(result.ready).toBe(true)
        expect(result.missing).toContain("websearch")
      }).pipe(Effect.provide(testLayer)),
    )
  })

  test("fails when required tool missing even if optional present", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const mcp = yield* MCPReadiness.Service
        const result = yield* mcp.check({
          id: "test-5",
          description: "Mixed MCP task",
          priority: "critical",
          allowedTools: [
            { name: "playwright", required: true },
            { name: "websearch", required: false },
          ],
        })
        expect(result.ready).toBe(false)
        expect(result.missing).toContain("playwright")
      }).pipe(Effect.provide(testLayer)),
    )
  })

  test("ping returns false when no MCP servers connected", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const mcp = yield* MCPReadiness.Service
        const connected = yield* mcp.ping
        expect(connected).toBe(false)
      }).pipe(Effect.provide(testLayer)),
    )
  })
})
