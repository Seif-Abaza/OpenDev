import { Effect } from "effect"
import { Log } from "@/util/log"
import { MCP } from "./index"
import { McpAuth } from "./auth"

export namespace McpValidation {
  const log = Log.create({ service: "mcp.validation" })

  export const MCP_FAILURE_PREFIX = "[MCP_FAILURE]"
  export const MCP_REQUIRED_ACTION_PREFIX = "[REQUIRED_ACTION]"

  export function formatFailure(reason: string, requiredAction: string): string {
    return `${MCP_FAILURE_PREFIX}: ${reason} | ${MCP_REQUIRED_ACTION_PREFIX}: ${requiredAction}`
  }

  export interface McpHealth {
    connected: boolean
    clientName?: string
    error?: string
  }

  export const health = (mcpName: string) =>
    Effect.gen(function* () {
      const mcp = yield* MCP.Service
      const statuses = yield* mcp.status()
      const s = statuses[mcpName]
      if (!s) {
        return {
          connected: false,
          error: `MCP server "${mcpName}" not found in configuration`,
        } satisfies McpHealth
      }
      if (s.status === "connected") {
        return { connected: true, clientName: mcpName } satisfies McpHealth
      }
      if (s.status === "disabled") {
        return { connected: false, error: `MCP server "${mcpName}" is disabled` } satisfies McpHealth
      }
      return {
        connected: false,
        error: s.status === "failed" ? s.error : `MCP server "${mcpName}" status: ${s.status}`,
      } satisfies McpHealth
    })

  export const requireHealthy = (mcpName: string) =>
    Effect.gen(function* () {
      const h = yield* health(mcpName)
      if (!h.connected) {
        return yield* Effect.fail(
          new McpValidationError(
            formatFailure(h.error ?? "Unknown MCP error", "Check MCP server configuration and ensure it is running"),
          ),
        )
      }
    })

  export class McpValidationError extends Error {
    readonly _tag = "McpValidationError"
    constructor(message: string) {
      super(message)
      this.name = "McpValidationError"
    }
  }

  export const validateAndExecute = <A>(mcpName: string, execute: () => Effect.Effect<A>) =>
    Effect.gen(function* () {
      yield* requireHealthy(mcpName)
      return yield* execute()
    }).pipe(
      Effect.catch((err) => {
        if (err instanceof McpValidationError) {
          log.error("mcp validation failed", { mcpName, error: err.message })
        }
        return Effect.fail(err)
      }),
    )
}
