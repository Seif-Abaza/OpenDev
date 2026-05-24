import { Effect } from "effect"
import { Log } from "@/util/log"
import { MCP } from "./index"
import { McpAuth } from "./auth"

// Enhanced connection error detection utilities
function isConnectionError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    return (
      message.includes("connection closed") ||
      message.includes("-32000") ||
      message.includes("econnreset") ||
      message.includes("etimedout") ||
      message.includes("connection terminated") ||
      message.includes("transport closed") ||
      message.includes("server closed") ||
      message.includes("mcp server crashed")
    )
  }
  return false
}

function formatConnectionError(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message
    if (message.includes("-32000")) {
      return "MCP connection failed with error code -32000 (Connection closed)"
    }
    if (message.includes("connection closed")) {
      return "MCP connection closed unexpectedly"
    }
    if (message.includes("econnreset")) {
      return "Network connection reset by peer"
    }
    if (message.includes("etimedout")) {
      return "Connection timeout - MCP server not responding"
    }
    if (message.includes("mcp server crashed")) {
      return "MCP server process crashed"
    }
  }
  return error instanceof Error ? error.message : "Connection failed"
}

function getConnectionErrorSuggestions(error: unknown): string[] {
  const suggestions: string[] = []
  
  if (isConnectionError(error)) {
    suggestions.push("Check if the MCP server is running")
    suggestions.push("Verify network connectivity")
    suggestions.push("Check MCP server logs for crash information")
    suggestions.push("Try restarting the MCP server")
    
    if (error instanceof Error && error.message.includes("-32000")) {
      suggestions.push("Error -32000 typically indicates server crash or invalid output during initialization")
    }
  }
  
  return suggestions
}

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

  /**
   * Enhanced version of requireHealthy that provides connection-error-specific diagnostics.
   * Detects -32000 and other connection errors and formats them with suggestions.
   */
  export const requireHealthyWithDiagnostics = (mcpName: string) =>
    Effect.gen(function* () {
      const h = yield* health(mcpName)
      if (!h.connected) {
        const errorMessage = h.error ?? "Unknown MCP error"

        // Check if this is a connection error (includes -32000)
        if (isConnectionError(new Error(errorMessage))) {
          const formatted = formatConnectionError(new Error(errorMessage))
          const suggestions = getConnectionErrorSuggestions(new Error(errorMessage))
          const suggestionText = suggestions.length > 0
            ? `\nPossible solutions:\n${suggestions.map((s, i) => `  ${i + 1}. ${s}`).join("\n")}`
            : ""

          return yield* Effect.fail(
            new McpValidationError(
              formatFailure(
                formatted + suggestionText,
                "Check MCP server status and network connectivity",
              ),
            ),
          )
        }

        return yield* Effect.fail(
          new McpValidationError(
            formatFailure(errorMessage, "Check MCP server configuration and ensure it is running"),
          ),
        )
      }
    })

  /**
   * Check if a specific MCP server error is a connection error
   */
  export const isConnectionError_ = (mcpName: string) =>
    Effect.gen(function* () {
      const h = yield* health(mcpName)
      if (!h.connected && h.error) {
        return isConnectionError(new Error(h.error))
      }
      return false
    })
}
