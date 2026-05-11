import { expect, test, describe } from "bun:test"
import { AgentRegistry, SecurityAuditStatus, SecurityAuditResultSchema } from "../../src/opendev/types"

describe("AgentRegistry", () => {
  test("contains all 8 verbatim agents", () => {
    const names = Object.keys(AgentRegistry)
    expect(names).toContain("DeepSeek Reasoner")
    expect(names).toContain("Nemotron 3 Super Free")
    expect(names).toContain("MiniMax M2.5 (free)")
    expect(names).toContain("Llama 3.3 70B Instruct (free)")
    expect(names).toContain("Elephant (free)")
    expect(names).toContain("Big Pickle")
    expect(names).toContain("Gemma 3 27B (free)")
    expect(names).toContain("LFM2.5-1.2B-Thinking (free)")
    expect(names.length).toBe(8)
  })

  test("Nemotron has veto authority", () => {
    const nemotron = AgentRegistry["Nemotron 3 Super Free"]
    expect(nemotron.vetoSignal).toBe("SECURITY_PASSED")
    expect(nemotron.capabilities).toContain("veto_authority")
  })

  test("DeepSeek Reasoner is code creator", () => {
    const ds = AgentRegistry["DeepSeek Reasoner"]
    expect(ds.capabilities).toContain("code_generation")
    expect(ds.capabilities).toContain("logic_verification")
  })

  test("all agents have unique IDs", () => {
    const ids = Object.values(AgentRegistry).map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe("SecurityAuditResultSchema", () => {
  test("validates PASSED result", () => {
    const result = SecurityAuditResultSchema.parse({
      status: "SECURITY_PASSED",
      findings: [],
      auditor: "nemotron3-auditor",
      timestamp: Date.now(),
    })
    expect(result.status).toBe("SECURITY_PASSED")
  })

  test("validates FAILED result with findings", () => {
    const result = SecurityAuditResultSchema.parse({
      status: "SECURITY_FAILED",
      findings: ["SQL injection in line 42", "Hardcoded API key"],
      remediation: "Use parameterized queries and env vars",
      auditor: "nemotron3-auditor",
      timestamp: Date.now(),
    })
    expect(result.status).toBe("SECURITY_FAILED")
    expect(result.findings.length).toBe(2)
    expect(result.remediation).toBeDefined()
  })

  test("rejects invalid status", () => {
    expect(() =>
      SecurityAuditResultSchema.parse({
        status: "INVALID",
        findings: [],
        auditor: "nemotron3-auditor",
        timestamp: Date.now(),
      }),
    ).toThrow()
  })

  test("rejects non-nemotron auditor", () => {
    expect(() =>
      SecurityAuditResultSchema.parse({
        status: "SECURITY_PASSED",
        findings: [],
        auditor: "deepseek-reasoner",
        timestamp: Date.now(),
      }),
    ).toThrow()
  })

  test("defaults findings to empty array", () => {
    const result = SecurityAuditResultSchema.parse({
      status: "SECURITY_PASSED",
      auditor: "nemotron3-auditor",
      timestamp: Date.now(),
    })
    expect(result.findings).toEqual([])
  })
})
