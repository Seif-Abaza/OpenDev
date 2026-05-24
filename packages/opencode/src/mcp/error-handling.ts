/**
 * Enhanced MCP Error Handling Utilities
 *
 * Provides specialized error detection and handling for MCP connection issues,
 * particularly for the "Connection closed" error (-32000) and related network problems.
 *
 * Features:
 * - Connection error detection with specific error code handling
 * - User-friendly error message formatting
 * - Actionable suggestions for connection errors
 * - Structured error logging with diagnostic context
 * - Integration with MCP status reporting
 */

import { Effect } from "effect"
import { Log } from "@/util/log"

export namespace McpErrorHandling {
  const log = Log.create({ service: "mcp.error-handling" })

  // ───────────────────────────────────────────
  // Error detection utilities
  // ───────────────────────────────────────────

  /**
   * Check if an error is specifically a connection transport error.
   * This includes the -32000 error code and various transport-level failures.
   */
  export function isConnectionError(error: unknown): boolean {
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
        message.includes("mcp server crashed") ||
        message.includes("connection failed") ||
        message.includes("connection lost") ||
        message.includes("broken pipe") ||
        message.includes("econnrefused") ||
        message.includes("enotfound")
      )
    }
    return false
  }

  /**
   * Check if an error is a protocol-level error
   */
  export function isProtocolError(error: unknown): boolean {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      return (
        message.includes("protocol error") ||
        message.includes("invalid message") ||
        message.includes("parsing error") ||
        message.includes("serialization error") ||
        message.includes("invalid response") ||
        message.includes("unexpected response") ||
        message.includes("json parse error")
      )
    }
    return false
  }

  /**
   * Check if an error is a timeout error
   */
  export function isTimeoutError(error: unknown): boolean {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      return (
        message.includes("timeout") ||
        message.includes("etimedout") ||
        message.includes("read timeout") ||
        message.includes("connection timeout") ||
        message.includes("timed out") ||
        message.includes("timedout")
      )
    }
    return false
  }

  /**
   * Check if an error is an initialization error (STDIO transport failed at startup)
   */
  export function isInitError(error: unknown): boolean {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      return (
        message.includes("init") ||
        message.includes("startup") ||
        message.includes("initialize") ||
        message.includes("spawn") ||
        message.includes("command not found") ||
        message.includes("enoent") ||
        message.includes("exit code")
      )
    }
    return false
  }

  // ───────────────────────────────────────────
  // Error formatting
  // ───────────────────────────────────────────

  /**
   * Categorize the error into a human-readable category
   */
  export function categorizeError(error: unknown): {
    category: "connection" | "protocol" | "timeout" | "init" | "auth" | "unknown"
    summary: string
  } {
    if (isConnectionError(error)) {
      return { category: "connection", summary: "MCP Transport Connection Error" }
    }
    if (isProtocolError(error)) {
      return { category: "protocol", summary: "MCP Protocol Error" }
    }
    if (isTimeoutError(error)) {
      return { category: "timeout", summary: "MCP Timeout Error" }
    }
    if (isInitError(error)) {
      return { category: "init", summary: "MCP Server Initialization Error" }
    }
    return { category: "unknown", summary: "Unknown MCP Error" }
  }

  /**
   * Format connection error into user-friendly message with category prefix
   */
  export function formatConnectionError(error: unknown): string {
    const { category, summary } = categorizeError(error)

    if (error instanceof Error) {
      const message = error.message

      // Specific error code handling for -32000
      if (message.includes("-32000")) {
        return (
          `[${summary}] MCP connection failed with error code -32000 (Connection closed). ` +
          `This typically means the MCP server process crashed, terminated unexpectedly, ` +
          `or produced invalid output during its initialization sequence.`
        )
      }

      // Connection closed
      if (message.includes("connection closed")) {
        return (
          `[${summary}] MCP connection closed unexpectedly. ` +
          `The transport layer terminated before the connection could be established.`
        )
      }

      // ECONNRESET
      if (message.includes("econnreset")) {
        return (
          `[${summary}] Network connection reset by peer. ` +
          `The remote MCP server forcibly closed the connection.`
        )
      }

      // ETIMEDOUT / Timeout
      if (isTimeoutError(error)) {
        return (
          `[${summary}] Connection timeout - MCP server is not responding. ` +
          `The server may be overloaded, unreachable, or the timeout may be too short.`
        )
      }

      // Server crash (local STDIO)
      if (message.includes("mcp server crashed") || message.includes("exit code")) {
        return `[${summary}] MCP server process crashed or exited unexpectedly.`
      }

      // Connection refused (remote)
      if (message.includes("econnrefused")) {
        return (
          `[${summary}] Connection refused. ` +
          `The MCP server is not accepting connections at the specified address.`
        )
      }

      // Host not found
      if (message.includes("enotfound")) {
        return (
          `[${summary}] MCP server host not found. ` +
          `The URL may be incorrect or the server is unreachable.`
        )
      }

      // Spawn/ENOENT (local command not found)
      if (message.includes("enoent") || message.includes("command not found") || message.includes("spawn")) {
        return (
          `[${summary}] MCP server command not found or failed to spawn. ` +
          `Check that the command path and executable are correct.`
        )
      }
    }

    // Fallback: return original error or default
    return error instanceof Error ? `[${summary}] ${error.message}` : summary
  }

  // ───────────────────────────────────────────
  // Actionable suggestions
  // ───────────────────────────────────────────

  /**
   * Get user-friendly action suggestions for connection errors
   */
  export function getConnectionErrorSuggestions(error: unknown): string[] {
    const suggestions: string[] = []
    const { category } = categorizeError(error)

    switch (category) {
      case "connection":
        suggestions.push("Check if the MCP server is running and accessible")
        suggestions.push("Verify network connectivity to the server")
        suggestions.push("Check MCP server logs for crash information or error messages")
        suggestions.push("Try restarting the MCP server")
        suggestions.push("Use `opencode mcp list` to check server status")
        suggestions.push("Use `opencode mcp debug <name>` for detailed diagnostics")

        if (error instanceof Error && error.message.includes("-32000")) {
          suggestions.push(
            "Error -32000 typically indicates: (1) Server produced invalid JSON on stderr, " +
            "(2) Server crashed during initialization, (3) Server process was killed unexpectedly",
          )
        }
        if (error instanceof Error && error.message.includes("econnrefused")) {
          suggestions.push("Verify the server port and address are correct")
          suggestions.push("Check if a firewall is blocking the connection")
        }
        break

      case "timeout":
        suggestions.push("Increase the MCP connection timeout in configuration (mcp.timeout)")
        suggestions.push("Check if the server is overloaded or under heavy load")
        suggestions.push("Verify network latency is within acceptable range")
        suggestions.push("Consider using a faster transport (e.g., StreamableHTTP instead of SSE)")
        break

      case "protocol":
        suggestions.push("Check MCP SDK version compatibility between client and server")
        suggestions.push("Update the MCP server to match the client protocol version")
        suggestions.push("The server may be using an unsupported or obsolete protocol")
        break

      case "init":
        suggestions.push("Verify the command exists and is executable in your PATH")
        suggestions.push("Check that all required dependencies are installed")
        suggestions.push("Try running the MCP server command manually to see error output")
        suggestions.push("Check the command arguments in your MCP configuration")
        break

      default:
        suggestions.push("Check MCP server configuration in opencode.json")
        suggestions.push("Review server logs for error messages")
        suggestions.push("Ensure the MCP server supports the required protocol version")
        break
    }

    return suggestions
  }

  /**
   * Format suggestions as a readable string
   */
  export function formatSuggestions(error: unknown): string {
    const suggestions = getConnectionErrorSuggestions(error)
    if (suggestions.length === 0) return ""

    return (
      "Possible solutions:\n" +
      suggestions.map((s, i) => `  ${i + 1}. ${s}`).join("\n")
    )
  }

  // ───────────────────────────────────────────
  // Structured error responses
  // ───────────────────────────────────────────

  /**
   * Create a structured error response with category, message, and suggestions
   */
  export function createErrorResponse(error: unknown): {
    status: "failed"
    error: string
    diagnostics?: {
      category: string
      suggestions: string[]
      serverError: string
    }
  } {
    const lastError = error instanceof Error ? error : new Error(String(error))
    const { category } = categorizeError(lastError)
    const errorMessage = formatConnectionError(lastError)
    const suggestions = getConnectionErrorSuggestions(lastError)

    return {
      status: "failed",
      error: errorMessage,
      diagnostics: {
        category,
        suggestions,
        serverError: lastError.message,
      },
    }
  }

  // ───────────────────────────────────────────
  // Enhanced logging
  // ───────────────────────────────────────────

  /**
   * Log connection error with full diagnostic context
   */
  export function logConnectionError(
    key: string,
    error: unknown,
    context?: Record<string, unknown>,
  ): void {
    const lastError = error instanceof Error ? error : new Error(String(error))
    const { category } = categorizeError(lastError)

    const logContext = {
      key,
      category,
      error: lastError.message,
      timestamp: new Date().toISOString(),
      ...context,
    }

    if (category === "connection" || category === "init") {
      log.error("MCP connection error", {
        ...logContext,
        stack: lastError.stack?.split("\n").slice(0, 5).join("\n"),
      })
    } else if (category === "timeout") {
      log.warn("MCP timeout", logContext)
    } else {
      log.debug("MCP connection issue", logContext)
    }
  }
}
