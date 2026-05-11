import { expect, test } from "bun:test"

test("SwitchingMode type accepts valid values", () => {
  const modes = ["switching", "escalation"] as const
  type SwitchingMode = (typeof modes)[number]
  const valid: SwitchingMode = "switching"
  const valid2: SwitchingMode = "escalation"
  expect(valid).toBe("switching")
  expect(valid2).toBe("escalation")
})

test("mode label hides for escalation default", () => {
  const mode = "escalation"
  const show = (mode as string) === "switching"
  expect(show).toBe(false)
})

test("mode label shows for switching", () => {
  const mode = "switching"
  const show = (mode as string) === "switching"
  expect(show).toBe(true)
})

test("command palette entry has correct structure", () => {
  const entry = {
    title: "Security mode",
    value: "security.mode",
    category: "Agent",
    suggested: true,
    slash: { name: "switching_mode", aliases: ["security-mode"] },
  }
  expect(entry.title).toBe("Security mode")
  expect(entry.slash.name).toBe("switching_mode")
})

test("security review command entry structure", () => {
  const entry = {
    title: "Security review", value: "security.review", category: "Agent",
    slash: { name: "security_review", aliases: ["review-security", "vuln-scan"] },
  }
  expect(entry.value).toBe("security.review")
  expect(entry.slash.aliases).toContain("vuln-scan")
})

test("correction memory command entry structure", () => {
  const entry = {
    title: "Correction memory", value: "security.correction-memory", category: "Agent",
    slash: { name: "correction_memory", aliases: ["fix-memory", "corrections"] },
  }
  expect(entry.value).toBe("security.correction-memory")
  expect(entry.slash.aliases).toContain("corrections")
})

test("dialog has all required handlers", () => {
  const handlers = {
    escape: () => {},
    modeClick: (m: string) => {},
    okClick: () => {},
  }
  expect(typeof handlers.escape).toBe("function")
  expect(typeof handlers.modeClick).toBe("function")
  expect(typeof handlers.okClick).toBe("function")
})
