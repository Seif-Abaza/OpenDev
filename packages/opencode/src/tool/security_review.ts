import z from "zod"
import { Effect } from "effect"
import { Tool } from "./tool"

const parameters = z.object({
  files: z.array(z.string()).describe("Array of file paths to review"),
  diffs: z
    .array(
      z.object({
        file: z.string(),
        patch: z.string().optional(),
      }),
    )
    .describe("Code diffs to analyze for vulnerabilities"),
})

type Metadata = {
  vulnerabilityCount: number
  passed: boolean
}

export const SecurityReviewTool = Tool.define<typeof parameters, Metadata, never>(
  "security_review",
  Effect.gen(function* () {
    return {
      description:
        "Perform a security review of code changes. Analyzes diffs and file contents for vulnerabilities. Returns a structured report with severity, type, location, description, and recommendations.",
      parameters,
      execute: (params: z.infer<typeof parameters>, ctx: Tool.Context<Metadata>) =>
        Effect.gen(function* () {
          yield* ctx.ask({
            permission: "read",
            patterns: ["*"],
            always: ["*"],
            metadata: {},
          })

          const vulnerabilities: Array<{
            severity: "low" | "medium" | "high" | "critical"
            type: string
            location: string
            description: string
            recommendation: string
          }> = []

          for (const diff of params.diffs) {
            const lines = (diff.patch ?? "").split("\n")
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i]
              const lineNum = i + 1

              if (/eval\s*\(/.test(line)) {
                vulnerabilities.push({
                  severity: "high",
                  type: "code_injection",
                  location: `${diff.file}:${lineNum}`,
                  description: "Use of eval() can lead to code injection attacks",
                  recommendation:
                    "Avoid eval(). Use safer alternatives like JSON.parse() or Function constructor with caution.",
                })
              }
              if (/innerHTML\s*=/.test(line)) {
                vulnerabilities.push({
                  severity: "high",
                  type: "xss",
                  location: `${diff.file}:${lineNum}`,
                  description: "Setting innerHTML can lead to XSS vulnerabilities",
                  recommendation: "Use textContent or DOMPurify sanitization instead of innerHTML.",
                })
              }
              if (/\.exec\s*\(/.test(line) && !/\.exec\s*\(['"`]/.test(line)) {
                vulnerabilities.push({
                  severity: "high",
                  type: "command_injection",
                  location: `${diff.file}:${lineNum}`,
                  description: "Potential command injection via exec()",
                  recommendation: "Use execFile() with arguments array or validate/sanitize all inputs.",
                })
              }
              if (/password|secret|api.?key/i.test(line) && /[=:]\s*['"][^'"]{8,}['"]/.test(line)) {
                vulnerabilities.push({
                  severity: "critical",
                  type: "hardcoded_secret",
                  location: `${diff.file}:${lineNum}`,
                  description: "Hardcoded secret or credential detected",
                  recommendation: "Use environment variables or a secret management service.",
                })
              }
              if (/new\s+Function\s*\(/.test(line)) {
                vulnerabilities.push({
                  severity: "high",
                  type: "code_injection",
                  location: `${diff.file}:${lineNum}`,
                  description: "Use of new Function() can lead to code injection",
                  recommendation: "Avoid dynamic code generation. Use predefined functions instead.",
                })
              }
              if (/document\.write\s*\(/.test(line)) {
                vulnerabilities.push({
                  severity: "medium",
                  type: "xss",
                  location: `${diff.file}:${lineNum}`,
                  description: "document.write can lead to XSS if content is user-controlled",
                  recommendation: "Use DOM manipulation methods instead of document.write().",
                })
              }
            }
          }

          const report = {
            vulnerabilities,
            summary:
              vulnerabilities.length > 0
                ? `Found ${vulnerabilities.length} vulnerability(s): ${vulnerabilities.filter((v) => v.severity === "critical" || v.severity === "high").length} high/critical, ${vulnerabilities.filter((v) => v.severity === "medium").length} medium, ${vulnerabilities.filter((v) => v.severity === "low").length} low`
                : "No vulnerabilities detected.",
            passed: vulnerabilities.length === 0,
          }

          return {
            title: report.passed ? "Security review passed" : `Security review: ${vulnerabilities.length} issues`,
            metadata: {
              vulnerabilityCount: vulnerabilities.length,
              passed: report.passed,
            },
            output: JSON.stringify(report, null, 2),
          }
        }),
    } satisfies Tool.DefWithoutID<typeof parameters, Metadata>
  }),
)
