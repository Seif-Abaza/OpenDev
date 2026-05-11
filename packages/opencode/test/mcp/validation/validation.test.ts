import { expect, test } from "bun:test"
import { McpValidation } from "../../../src/mcp/validation"

test("formatFailure produces correct MCP error format", () => {
  const msg = McpValidation.formatFailure("Connection refused", "Check server is running on port 8080")
  expect(msg).toContain("[MCP_FAILURE]")
  expect(msg).toContain("[REQUIRED_ACTION]")
  expect(msg).toContain("Connection refused")
  expect(msg).toContain("Check server is running on port 8080")
  expect(msg).toMatch(/^\[MCP_FAILURE\]: /)
})

test("formatFailure with different content", () => {
  const msg = McpValidation.formatFailure("Server not found", "Verify MCP config and restart the server")
  expect(msg).toContain("Server not found")
  expect(msg).toContain("Verify MCP config")
  expect(msg).toContain(" | ")
})

test("McpValidationError is an Error instance", () => {
  const err = new McpValidation.McpValidationError("test error")
  expect(err).toBeInstanceOf(Error)
  expect(err._tag).toBe("McpValidationError")
  expect(err.message).toBe("test error")
})
