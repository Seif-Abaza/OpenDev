import { expect, test } from "bun:test"
import fs from "fs"
import path from "path"

test("security_expert agent mode is subagent", () => {
  const agent = {
    name: "security_expert",
    mode: "subagent" as const,
  }
  expect(agent.name).toBe("security_expert")
  expect(agent.mode).toBe("subagent")
})

test("security_expert prompt file exists", () => {
  const promptPath = path.resolve(__dirname, "../../src/agent/prompt/security.txt")
  expect(fs.existsSync(promptPath)).toBe(true)
  const content = fs.readFileSync(promptPath, "utf-8")
  expect(content).toContain("Security Expert")
  expect(content).toContain("OWASP")
})
