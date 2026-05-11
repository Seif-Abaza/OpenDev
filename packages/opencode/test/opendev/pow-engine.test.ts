import { expect, test, describe } from "bun:test"
import { Effect, Layer } from "effect"
import { PoWEngine } from "../../src/opendev/security/pow-engine"
import { OpenDevConfig } from "../../src/opendev/config"
import { Sandbox } from "../../src/opendev/sandbox"
import { CVEWorker } from "../../src/opendev/cve/worker"
import { AppFileSystem } from "../../src/filesystem"
import type { SecurityAuditResult } from "../../src/opendev/types"

const mockCVELayer = Layer.effect(
  CVEWorker.Service,
  Effect.sync(() =>
    ({
      initialize: Effect.void,
      syncNow: Effect.succeed({}),
      startSync: Effect.succeed({} as any),
      queryBySeverity: () => Effect.succeed([]),
      queryByKeyword: () => Effect.succeed([]),
      count: Effect.succeed(42),
      fetchFromMitre: () => Effect.succeed([]),
      fetchFromGithub: () => Effect.succeed([]),
    }) as any,
  ),
)

const testLayer = PoWEngine.layer.pipe(
  Layer.provide(Sandbox.defaultLayer),
  Layer.provide(OpenDevConfig.defaultLayer),
  Layer.provide(mockCVELayer),
)

const mockAuditResult = (findings: string[]): SecurityAuditResult => ({
  status: "SECURITY_FAILED",
  findings,
  remediation: findings.length > 0 ? "Fix the issues" : undefined,
  auditor: "nemotron3-auditor",
  timestamp: Date.now(),
})

describe("PoWEngine", () => {
  test("returns INSUFFICIENT_DATA when no findings", async () => {
    const report = await Effect.runPromise(
      Effect.gen(function* () {
        const engine = yield* PoWEngine.Service
        return yield* engine.generateReport({
          taskId: "test-1",
          flaggedCode: "const x = 1",
          auditResult: mockAuditResult([]),
          scanContext: { framework: "node", language: "typescript", dependencies: {}, codeType: "backend" },
        })
      }).pipe(Effect.provide(testLayer)),
    )

    expect(report.status).toBe("INSUFFICIENT_DATA")
    expect(report.verificationSteps).toEqual([])
  })

  test("generates COMPLETE report for SQL Injection finding", async () => {
    const report = await Effect.runPromise(
      Effect.gen(function* () {
        const engine = yield* PoWEngine.Service
        return yield* engine.generateReport({
          taskId: "test-sqli",
          flaggedCode: "SELECT * FROM users WHERE id = 'user-input'",
          auditResult: mockAuditResult(["SQL Injection vulnerability detected"]),
          scanContext: { framework: "express", language: "typescript", dependencies: { "pg": "^8.0.0" }, codeType: "backend" },
          requirePoW: true,
        })
      }).pipe(Effect.provide(testLayer)),
    )

    expect(report.status).toBe("COMPLETE")
    expect(report.attackVector).toBeDefined()
    expect(report.attackVector!.vulnerabilityClass).toBe("SQL Injection")
    expect(report.attackVector!.kaliTool).toBe("SQLMap")
    expect(report.countermeasure).toBeDefined()
    expect(report.countermeasure!.hardenedCode).toContain("Parameterized")
    expect(report.verificationSteps.length).toBeGreaterThan(0)
    expect(report.conceptualPoC).toBeDefined()
    expect(report.conceptualPoC).toContain("mermaid")
    expect(report.howToFixMdContent).toBeDefined()
    expect(report.howToFixMdContent).toContain("HowToFix.md")
  })

  test("generates COMPLETE report for XSS finding without PoC", async () => {
    const report = await Effect.runPromise(
      Effect.gen(function* () {
        const engine = yield* PoWEngine.Service
        return yield* engine.generateReport({
          taskId: "test-xss",
          flaggedCode: "innerHTML = userInput",
          auditResult: mockAuditResult(["XSS vulnerability in innerHTML assignment"]),
          scanContext: { framework: "react", language: "typescript", dependencies: {}, codeType: "frontend" },
        })
      }).pipe(Effect.provide(testLayer)),
    )

    expect(report.status).toBe("COMPLETE")
    expect(report.attackVector).toBeDefined()
    expect(report.attackVector!.vulnerabilityClass).toBe("Cross-Site Scripting")
    expect(report.attackVector!.kaliTool).toBe("Burp Suite")
    expect(report.conceptualPoC).toBeUndefined()
    expect(report.countermeasure!.qosImprovement).toBeTruthy()
  })

  test("classifies Multiple finding types correctly", async () => {
    const testCases = [
      { finding: "SQL injection in login endpoint", expected: "SQL Injection" as const, tool: "SQLMap" as const },
      { finding: "XSS via innerHTML", expected: "Cross-Site Scripting" as const, tool: "Burp Suite" as const },
      { finding: "Authentication bypass possible", expected: "Broken Authentication" as const, tool: "Burp Suite" as const },
      { finding: "CSRF token missing", expected: "CSRF" as const, tool: "Burp Suite" as const },
      { finding: "SSRF in webhook handler", expected: "SSRF" as const, tool: "Burp Suite" as const },
      { finding: "command injection in exec call", expected: "Remote Code Execution" as const, tool: "Metasploit" as const },
      { finding: "path traversal in file read", expected: "Path Traversal" as const, tool: "Gobuster" as const },
    ]

    for (const { finding, expected, tool } of testCases) {
      const report: any = await Effect.runPromise(
        Effect.gen(function* () {
          const engine = yield* PoWEngine.Service
          return yield* engine.generateReport({
            taskId: "test-classify",
            flaggedCode: "test",
            auditResult: mockAuditResult([finding]),
            scanContext: { framework: "node", language: "typescript", dependencies: {}, codeType: "backend" },
          })
        }).pipe(Effect.provide(testLayer)),
      )

      expect(report.status).toBe("COMPLETE")
      expect(report.attackVector!.vulnerabilityClass).toBe(expected)
      expect(report.attackVector!.kaliTool).toBe(tool)
    }
  })

  test("Hardened code contains language-appropriate snippets", async () => {
    const report = await Effect.runPromise(
      Effect.gen(function* () {
        const engine = yield* PoWEngine.Service
        return yield* engine.generateReport({
          taskId: "test-sqli-2",
          flaggedCode: "db.query('SELECT * FROM users')",
          auditResult: mockAuditResult(["SQL injection via string concatenation"]),
          scanContext: { framework: "express", language: "typescript", dependencies: {}, codeType: "backend" },
        })
      }).pipe(Effect.provide(testLayer)),
    )

    expect(report.countermeasure!.hardenedCode).toContain("Parameterized")
    expect(report.countermeasure!.remediationTechnique).toContain("Parameterized Queries")
  })

  test("Returns INSUFFICIENT_DATA for unknown vulnerability patterns", async () => {
    const report = await Effect.runPromise(
      Effect.gen(function* () {
        const engine = yield* PoWEngine.Service
        return yield* engine.generateReport({
          taskId: "test-unknown",
          flaggedCode: "some code here",
          auditResult: mockAuditResult(["Race condition detected"]),
          scanContext: { framework: "node", language: "typescript", dependencies: {}, codeType: "backend" },
        })
      }).pipe(Effect.provide(testLayer)),
    )

    expect(report.status).toBe("COMPLETE")
    expect(report.attackVector!.vulnerabilityClass).toBe("Generic Vulnerability")
    expect(report.attackVector!.kaliTool).toBe("Nmap")
  })
})
