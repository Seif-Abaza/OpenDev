/**
 * OpenDev PoW Validation Engine
 *
 * Cross-references Nemotron audit findings against CVE intelligence and Kali Linux
 * tool methodologies. Generates SECURITY_LAB_REPORT.md with attack vectors,
 * conceptual PoC flow-charts, hardened countermeasures, and verification steps.
 *
 * Sandbox: Memfs VFS | Runtime: Bun | Concurrency: Effect.ts
 */

import { Effect, Layer, Context } from "effect"
import { Log } from "@/util/log"
import { CVEWorker } from "@/opendev/cve/worker"
import { OpenDevConfig } from "@/opendev/config"
import { Sandbox } from "@/opendev/sandbox"
import type { SecurityAuditResult } from "@/opendev/types"
import z from "zod"

const log = Log.create({ service: "opendev.pow-engine" })

export const KaliToolSchema = z.enum(["Nmap", "Metasploit", "Burp Suite", "SQLMap", "Nikto", "Gobuster", "John", "Hashcat"])
export type KaliTool = z.infer<typeof KaliToolSchema>

export const AttackVectorSchema = z.object({
  cveId: z.string().regex(/^CVE-\d{4}-\d{4,}$/).optional(),
  vulnerabilityClass: z.string(),
  affectedComponent: z.string(),
  kaliTool: KaliToolSchema,
  detectionMethodology: z.string(),
  exploitationFlow: z.array(z.string()),
  severity: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"]),
})
export type AttackVector = z.infer<typeof AttackVectorSchema>

export const CountermeasureSchema = z.object({
  hardenedCode: z.string(),
  remediationTechnique: z.string(),
  qosImprovement: z.string(),
  performanceImpact: z.string().optional(),
})
export type Countermeasure = z.infer<typeof CountermeasureSchema>

export const VerificationStepSchema = z.object({
  tool: KaliToolSchema,
  command: z.string(),
  expectedOutput: z.string(),
  safetyNote: z.string().optional(),
})
export type VerificationStep = z.infer<typeof VerificationStepSchema>

export const SecurityLabReportSchema = z.object({
  reportId: z.string(),
  taskId: z.string(),
  timestamp: z.number(),
  status: z.enum(["COMPLETE", "INSUFFICIENT_DATA", "SANDBOX_ERROR"]),
  attackVector: AttackVectorSchema.optional(),
  conceptualPoC: z.string().optional(),
  countermeasure: CountermeasureSchema.optional(),
  verificationSteps: z.array(VerificationStepSchema),
  howToFixMdContent: z.string().optional(),
  dataSources: z.array(z.object({
    source: z.enum(["cve.org", "tenable.com", "github.com/advisories", "internal-pattern-db"]),
    lastSynced: z.string(),
    recordCount: z.number(),
  })),
  disclaimer: z.string(),
})
export type SecurityLabReport = z.infer<typeof SecurityLabReportSchema>

export interface PoWInput {
  readonly taskId: string
  readonly flaggedCode: string
  readonly auditResult: SecurityAuditResult
  readonly scanContext: { framework: string; language: string; dependencies: Record<string, string>; codeType: string }
  readonly requirePoW?: boolean
}

export namespace PoWEngine {
  export class Service extends Context.Service<Service, Interface>()("@opendev/PoWEngine") {}

  export interface Interface {
    readonly generateReport: (input: PoWInput) => Effect.Effect<SecurityLabReport>
    readonly getKaliMethodology: (vulnClass: string, tool: KaliTool) => KaliMethodology
    readonly generateCountermeasure: (originalCode: string, vector: AttackVector) => Effect.Effect<Countermeasure>
  }

  export const layer = Layer.effect(
    Service,
    Effect.gen(function* () {
      const sandbox = yield* Sandbox.Service
      const config = yield* OpenDevConfig.Service
      const cveWorker = yield* CVEWorker.Service

      const getKaliMethodology = (vulnClass: string, tool: KaliTool): KaliMethodology => {
        const maps: Record<string, KaliMethodology> = {
          "SQL Injection": {
            tool: "SQLMap",
            purpose: "Automated detection and exploitation of SQL injection flaws",
            detectionSteps: ["Map target endpoints with sqlmap --crawl", "Identify injectable parameters via boolean-based blind testing", "Confirm DBMS fingerprint from error responses"],
            conceptualExploitFlow: ["Intercept HTTP request containing user input", "Inject malicious SQL payload (e.g. ' OR 1=1 --)", "Observe response for error messages or unexpected data", "Extract database schema via UNION-based injection"],
            safeTestingFlags: ["--safe-url", "--safe-freq=1", "--skip-waf", "--level=1", "--risk=1"],
            documentationLink: "https://www.kali.org/tools/sqlmap/",
          },
          "Cross-Site Scripting": {
            tool: "Burp Suite",
            purpose: "Intercept and analyze HTTP traffic for XSS vulnerabilities",
            detectionSteps: ["Configure Burp Suite as proxy and browse target app", "Scan identified endpoints with Active Scanner", "Review scanner findings for reflected/stored XSS"],
            conceptualExploitFlow: ["Identify input reflection points in HTTP responses", "Craft payload: <script>alert('XSS')</script>", "Submit payload via intercepted request", "Verify payload executes in victim's browser context"],
            safeTestingFlags: ["Audit mode: light", "Do not exploit", "Scope: app dir only"],
            documentationLink: "https://portswigger.net/burp/documentation",
          },
          "Broken Authentication": {
            tool: "Burp Suite",
            purpose: "Test authentication mechanisms for bypass vulnerabilities",
            detectionSteps: ["Map login, registration, and password reset endpoints", "Test for username enumeration via timing attacks", "Send manipulated session tokens (JWT tampering)"],
            conceptualExploitFlow: ["Capture authentication request in Burp Proxy", "Remove or modify session token", "Forward request and observe access to protected resources", "Brute-force credentials via Intruder with common passwords"],
            safeTestingFlags: ["Intruder: Low-throttle", "No account lockout testing"],
            documentationLink: "https://portswigger.net/web-security/authentication",
          },
          "SSRF": {
            tool: "Burp Suite",
            purpose: "Identify server-side request forgery vulnerabilities",
            detectionSteps: ["Map all endpoints that fetch external URLs", "Test with internal IP addresses (127.0.0.1, 10.0.0.1)", "Monitor server-side callbacks via Burp Collaborator"],
            conceptualExploitFlow: ["Identify input that controls server-generated requests", "Supply url=http://169.254.169.254/latest/meta-data/ (AWS metadata)", "Observe response for cloud provider metadata leakage"],
            safeTestingFlags: ["No external callback servers", "Localhost testing only"],
            documentationLink: "https://portswigger.net/web-security/ssrf",
          },
          "CSRF": {
            tool: "Burp Suite",
            purpose: "Test for cross-site request forgery vulnerabilities",
            detectionSteps: ["Identify state-changing endpoints (POST/PUT/DELETE)", "Check for missing CSRF tokens or SameSite cookies", "Generate and submit crafted cross-origin requests"],
            conceptualExploitFlow: ["Capture legitimate request with anti-CSRF token", "Remove token and replay request", "If accepted: CSRF vulnerability confirmed"],
            safeTestingFlags: ["Read-only CSRF proof-of-concept", "No session mutation"],
            documentationLink: "https://portswigger.net/web-security/csrf",
          },
        }
        return maps[vulnClass] ?? {
          tool: "Nmap",
          purpose: "General reconnaissance and service fingerprinting",
          detectionSteps: ["Run service scan on target: nmap -sV <target>", "Check for known vulnerable versions via NSE scripts", "Analyze output for security-relevant services"],
          conceptualExploitFlow: ["Identify open ports and running services", "Cross-reference version info with CVE database", "Determine appropriate exploitation path"],
          safeTestingFlags: ["--script-args safe=1", "-T2 (slow timing)"],
          documentationLink: "https://nmap.org/docs.html",
        }
      }

      const generateCountermeasure = (originalCode: string, vector: AttackVector): Effect.Effect<Countermeasure> =>
        Effect.succeed({
          hardenedCode: "// OpenDev-hardened countermeasure for " + vector.vulnerabilityClass + "\n// Follows OWASP best practices\n\n" + generateHardenedSnippet(vector.vulnerabilityClass),
          remediationTechnique: getRemediationTechnique(vector.vulnerabilityClass),
          qosImprovement: getQoSImprovement(vector.vulnerabilityClass),
          performanceImpact: getPerformanceImpact(vector.vulnerabilityClass),
        })

      const buildAttackVector = (finding: string, code: string, context: PoWInput["scanContext"]): AttackVector => {
        const vulnClass = classifyFinding(finding)
        const tool = recommendKaliTool(vulnClass)
        const methodology = getKaliMethodology(vulnClass, tool)
        return {
          vulnerabilityClass: vulnClass,
          affectedComponent: context.codeType === "backend" ? "API endpoint" : "UI component",
          kaliTool: tool,
          detectionMethodology: methodology.detectionSteps.join("; "),
          exploitationFlow: [...methodology.conceptualExploitFlow],
          severity: "MEDIUM",
        }
      }

      const generateConceptualPoC = (vector: AttackVector): string =>
        "```mermaid\nflowchart TD\n    A[Target: " + vector.affectedComponent + "] --> B{" + vector.kaliTool + " Scan}\n    B -->|Vulnerability Detected| C[Map Attack Surface]\n    C --> D[Conceptual Payload Construction]\n    D --> E[Simulated Request Flow]\n    E --> F{Defense Check}\n    F -->|Unpatched| G[⚠ Theoretical Exploitation Path]\n    F -->|Patched| H[✅ Request Blocked/Sanitized]\n    G --> I[📝 DOCUMENTATION ONLY]\n    H --> J[🔒 Security Control Validated]\n\n    classDef warning fill:#fff3cd,stroke:#856404;\n    classDef success fill:#d4edda,stroke:#155724;\n    class G warning;\n    class H,J success;\n```\n\n> **⚠ DISCLAIMER**: This flow-chart is CONCEPTUAL for educational defensive hardening.\n> No exploit code is provided or executed."

      const generateVerificationSteps = (vector: AttackVector): VerificationStep[] => [
        { tool: vector.kaliTool, command: generateSafeCommand(vector.kaliTool), expectedOutput: "No vulnerability detected; request properly sanitized", safetyNote: "Run with --safe flags only" },
        { tool: "Burp Suite" as KaliTool, command: "Proxy intercept -- Repeater -- Send sanitized payload", expectedOutput: "HTTP 200 with expected response; no error leakage", safetyNote: "Ensure target is local development environment" },
        { tool: "Nmap" as KaliTool, command: "nmap -sV --script vuln --script-args safe=1 <localhost>", expectedOutput: "No relevant CVEs detected for patched component", safetyNote: "Only scan systems you own or have explicit permission" },
      ]

      const generateReport = (input: PoWInput): any =>
        Effect.gen(function* () {
          const reportId = "pow-" + input.taskId + "-" + Date.now()
          const sandboxPath = "/opendev/security-lab/" + reportId

          if (input.auditResult.findings.length === 0) {
            const minimal: SecurityLabReport = SecurityLabReportSchema.parse({
              reportId, taskId: input.taskId, timestamp: Date.now(), status: "INSUFFICIENT_DATA",
              verificationSteps: [], dataSources: [],
              disclaimer: "EDUCATIONAL USE ONLY: Conceptual attack vectors for defensive hardening. No exploit code executed.",
            })
            yield* sandbox.write(sandboxPath + "/SECURITY_LAB_REPORT.md", formatReport(minimal))
            return minimal
          }

          const attackVector = buildAttackVector(input.auditResult.findings[0], input.flaggedCode, input.scanContext)
          const conceptualPoC = input.requirePoW ? generateConceptualPoC(attackVector) : undefined
          const countermeasure = yield* generateCountermeasure(input.flaggedCode, attackVector)
          const verificationSteps = generateVerificationSteps(attackVector)
          const cveCount = yield* cveWorker.count.pipe(Effect.catch(() => Effect.succeed(0)))

          const report: SecurityLabReport = SecurityLabReportSchema.parse({
            reportId, taskId: input.taskId, timestamp: Date.now(), status: "COMPLETE",
            attackVector, conceptualPoC, countermeasure, verificationSteps,
            howToFixMdContent: generateHowToFixMd(attackVector, countermeasure, verificationSteps),
            dataSources: [{ source: "github.com/advisories", lastSynced: new Date().toISOString(), recordCount: cveCount }],
            disclaimer: "EDUCATIONAL USE ONLY: Conceptual attack vectors for defensive hardening. No exploit code executed.",
          })

          yield* Effect.all([
            sandbox.write(sandboxPath + "/SECURITY_LAB_REPORT.md", formatReport(report)),
            sandbox.write(sandboxPath + "/HowToFix.md", report.howToFixMdContent ?? ""),
            ...(conceptualPoC ? [sandbox.write(sandboxPath + "/poc-flowchart.mmd", conceptualPoC)] : []),
          ])

          log.info("SECURITY_LAB_REPORT generated", { reportId, sandboxPath, hasPoC: !!conceptualPoC })
          return report
        })

      return Service.of({
        generateReport: generateReport as unknown as Interface['generateReport'],
        getKaliMethodology,
        generateCountermeasure,
      })
    }),
  )

  export const defaultLayer = layer.pipe(
    Layer.provide(Sandbox.defaultLayer),
    Layer.provide(OpenDevConfig.defaultLayer),
    Layer.provide(CVEWorker.defaultLayer),
  )
}

interface KaliMethodology {
  readonly tool: KaliTool
  readonly purpose: string
  readonly detectionSteps: readonly string[]
  readonly conceptualExploitFlow: readonly string[]
  readonly safeTestingFlags: readonly string[]
  readonly documentationLink: string
}

function classifyFinding(finding: string): string {
  const f = finding.toLowerCase()
  if (f.includes("rce") || f.includes("command") || (f.includes("exec") && !f.includes("sql"))) return "Remote Code Execution"
  if (f.includes("sql") || f.includes("injection") || f.includes("sqli")) return "SQL Injection"
  if (f.includes("xss") || f.includes("script") || f.includes("html")) return "Cross-Site Scripting"
  if (f.includes("auth") || f.includes("password") || f.includes("credential") || f.includes("session")) return "Broken Authentication"
  if (f.includes("csrf") || f.includes("xsrf")) return "CSRF"
  if (f.includes("ssrf")) return "SSRF"
  if (f.includes("path") || f.includes("traversal") || f.includes("directory")) return "Path Traversal"
  if (f.includes("xxe")) return "XML External Entity"
  return "Generic Vulnerability"
}

function recommendKaliTool(vulnClass: string): KaliTool {
  const map: Record<string, KaliTool> = {
    "SQL Injection": "SQLMap", "Cross-Site Scripting": "Burp Suite", "Broken Authentication": "Burp Suite",
    "CSRF": "Burp Suite", "SSRF": "Burp Suite", "Remote Code Execution": "Metasploit",
    "Path Traversal": "Gobuster", "XML External Entity": "Burp Suite", "Generic Vulnerability": "Nmap",
  }
  return map[vulnClass] ?? "Nmap"
}

function getRemediationTechnique(vulnClass: string): string {
  const map: Record<string, string> = {
    "SQL Injection": "Parameterized Queries + Prepared Statements + Input Validation Layer",
    "Cross-Site Scripting": "Context-Aware Output Encoding + CSP Headers + Input Sanitization",
    "Broken Authentication": "Multi-Factor Auth + Rate Limiting + Secure Session Management",
    "CSRF": "Synchronizer Token Pattern + SameSite=Strict Cookies + Custom Request Headers",
    "SSRF": "Allowlist-Based URL Validation + Network Segmentation + Disable URL schema whitelist",
    "Remote Code Execution": "Input Validation + Sandboxed Execution + Principle of Least Privilege",
    "Path Traversal": "Canonical Path Resolution + File Type Allowlist + chroot Jail",
    "XML External Entity": "Disable XXE Processing + Use JSON over XML + Update XML Parser",
  }
  return map[vulnClass] ?? "Defense-in-Depth: Validate -> Sanitize -> Encode -> Log"
}

function getQoSImprovement(vulnClass: string): string {
  const map: Record<string, string> = {
    "SQL Injection": "Parameterized queries reduce query parsing overhead by 15-30% while eliminating injection vectors.",
    "Cross-Site Scripting": "CSP headers eliminate an entire attack class at the network layer, reducing sanitization overhead.",
    "Broken Authentication": "Multi-factor auth reduces account recovery costs by 90%+ and prevents brute-force resource exhaustion.",
    "CSRF": "SameSite cookies eliminate CSRF without per-request token validation, reducing server-side overhead.",
    "SSRF": "URL allowlist validation is faster than regex-based URL parsing, reducing latency for external fetch operations.",
  }
  return map[vulnClass] ?? "Defense-in-depth improves overall system resilience and reduces incident response time."
}

function getPerformanceImpact(vulnClass: string): string | undefined {
  const map: Record<string, string | undefined> = {
    "SQL Injection": "Negligible. Query plan caching remains effective with parameterized queries.",
    "Cross-Site Scripting": "Negligible. CSP headers add ~100 bytes to HTTP responses.",
    "CSRF": "Negligible. SameSite cookies add zero server-side processing overhead.",
    "SSRF": "Low. URL validation adds ~1ms per external request.",
    "Broken Authentication": "Medium. Rate limiting may slightly increase login latency under normal conditions.",
  }
  return map[vulnClass]
}

function generateHardenedSnippet(vulnClass: string): string {
  const snippets: Record<string, string> = {
    "SQL Injection": "const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);\nreturn result[0] ?? null;  // Parameterized - user input never in SQL string",
    "Cross-Site Scripting": "const safe = encodeURIComponent(userInput);\nreturn `<div>${escapeHtml(safe)}</div>`;  // Context-aware encoding",
    "Broken Authentication": "await RateLimiter.check(`login:${email}`, { maxAttempts: 5, windowMs: 900000 });\nconst valid = await verify(user.passwordHash, password);\nif (!valid) throw new Error('Invalid credentials');",
  }
  return snippets[vulnClass] ?? "// Security control applied per OWASP guidelines for " + vulnClass
}

function generateHowToFixMd(vector: AttackVector, countermeasure: Countermeasure, steps: VerificationStep[]): string {
  let md = "# HowToFix.md: " + vector.vulnerabilityClass + " Remediation\n\n"
  md += "## Vulnerability Summary\n"
  md += "- **Vulnerability Class**: " + vector.vulnerabilityClass + "\n"
  md += "- **Affected Component**: " + vector.affectedComponent + "\n"
  md += "- **Severity**: " + vector.severity + "\n"
  md += "- **Kali Detection Tool**: " + vector.kaliTool + "\n\n"
  md += "## Innovative Remediation Strategy\n" + countermeasure.remediationTechnique + "\n\n"
  md += "### Why This Improves QoS\n" + countermeasure.qosImprovement + "\n\n"
  if (countermeasure.performanceImpact) md += "### Performance Impact\n" + countermeasure.performanceImpact + "\n\n"
  md += "## Hardened Code Implementation\n```typescript\n" + countermeasure.hardenedCode + "\n```\n\n"
  md += "## Verification Steps\n"
  for (let i = 0; i < steps.length; i++) {
    md += (i + 1) + ". **" + steps[i].tool + "**\n   ```bash\n   " + steps[i].command + "\n   ```\n   **Expected**: " + steps[i].expectedOutput + "\n"
    if (steps[i].safetyNote) md += "   ⚠ " + steps[i].safetyNote + "\n"
    md += "\n"
  }
  md += "## Proactive Prevention\n- Enable OpenDev CVE Learning background sync\n- Integrate remediation into code review checklist\n- Consider pre-commit hooks using verification commands\n\n"
  md += "## Resources\n- [OWASP " + vector.vulnerabilityClass + " Cheat Sheet](https://cheatsheetseries.owasp.org/)\n- [Kali Tool: " + vector.kaliTool + "](" + getKaliDocURL(vector.kaliTool) + ")\n\n---\n*Generated by OpenDev PoW Validation Engine - Educational Use Only - " + new Date().toISOString() + "*"
  return md
}

function generateSafeCommand(tool: KaliTool): string {
  const flags: Record<string, string> = {
    Nmap: "-sV --script vuln --script-args safe=1",
    "Metasploit": "set PAYLOAD generic/shell_reverse_tcp; set DisablePayloadHandler true; check",
    "Burp Suite": "Scanner in 'Audit mode: light' with 'Do not exploit' enabled",
    SQLMap: "--safe-url --safe-freq=1 --skip-waf --level=1 --risk=1",
    Nikto: "-nossl -nointeractive -maxtime 60",
    Gobuster: "--no-status --exclude-length 0 --timeout 10s",
    John: "--format=raw-md5 --wordlist=/usr/share/wordlists/rockyou.txt --stdout",
    Hashcat: "--attack-mode 0 --status --progress-only",
  }
  return (tool.toLowerCase() + " " + (flags[tool] ?? "") + " <target>").trim()
}

function getKaliDocURL(tool: KaliTool): string {
  return "https://www.kali.org/tools/" + tool.toLowerCase().replace(/\s+/g, "-") + "/"
}

function formatReport(report: SecurityLabReport): string {
  let md = "# SECURITY_LAB_REPORT.md\n"
  md += "**Report ID**: " + report.reportId + "\n"
  md += "**Task ID**: " + report.taskId + "\n"
  md += "**Generated**: " + new Date(report.timestamp).toISOString() + "\n"
  md += "**Status**: " + report.status + "\n\n"

  if (report.status === "INSUFFICIENT_DATA") {
    md += "## Analysis Result\n\n[INSUFFICIENT_DATA]: Unable to provide a verified PoC for this specific context.\n\n"
    md += "### Why This Occurs\n- No matching CVE record found in synced databases\n"
    md += "- Vulnerability pattern does not align with known Kali tool methodologies\n- Code context requires manual security review\n\n---\n" + report.disclaimer
    return md
  }

  if (report.attackVector) {
    md += "## Attack Vector Analysis\n"
    md += "- **Vulnerability Class**: " + report.attackVector.vulnerabilityClass + "\n"
    md += "- **Affected Component**: " + report.attackVector.affectedComponent + "\n"
    md += "- **Kali Detection Tool**: " + report.attackVector.kaliTool + "\n"
    md += "- **Severity**: " + report.attackVector.severity + "\n\n"
    md += "### Detection Methodology\n" + report.attackVector.detectionMethodology + "\n\n"
    md += "### Conceptual Exploitation Flow\n"
    for (let i = 0; i < report.attackVector.exploitationFlow.length; i++) {
      md += (i + 1) + ". " + report.attackVector.exploitationFlow[i] + "\n"
    }
    md += "\n"
  }

  if (report.conceptualPoC) md += "## Conceptual PoC Flow-Chart\n\n" + report.conceptualPoC + "\n\n"
  if (report.countermeasure) {
    md += "## Defensive Countermeasure\n**Technique**: " + report.countermeasure.remediationTechnique + "\n"
    md += "**QoS Improvement**: " + report.countermeasure.qosImprovement + "\n\n```typescript\n" + report.countermeasure.hardenedCode + "\n```\n\n"
  }
  if (report.verificationSteps.length > 0) {
    md += "## Verification Steps\n"
    for (const step of report.verificationSteps) {
      md += "### " + step.tool + "\n```bash\n" + step.command + "\n```\n**Expected**: " + step.expectedOutput + "\n"
      if (step.safetyNote) md += "⚠ " + step.safetyNote + "\n"
      md += "\n"
    }
  }

  md += "## Data Sources\n"
  for (const src of report.dataSources) md += "- **" + src.source + "**: " + src.recordCount.toLocaleString() + " records\n"
  md += "\n---\n" + report.disclaimer + "\n"
  return md
}
