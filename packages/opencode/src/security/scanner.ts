import { Effect, Layer, Context, FileSystem } from "effect"
import { CveService } from "./cve"
import { AstScanner } from "./ast-scan"
import type { Finding, SecurityReport, Severity } from "./types"
import { Log } from "@/util/log"

export namespace SecurityScanner {
  const log = Log.create({ service: "security.scanner" })

  export interface Interface {
    readonly scan: (directory: string) => Effect.Effect<SecurityReport>
    readonly scanFile: (path: string, content: string) => Effect.Effect<Finding[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/SecurityScanner") {}

  const SECRET_PATTERNS: { pattern: RegExp; severity: Severity; rule: string }[] = [
    { pattern: /(?:api[_-]?key|apikey)['"]?\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i, severity: "high", rule: "api-key" },
    { pattern: /(?:secret|token)['"]?\s*[:=]\s*['"][A-Za-z0-9_\-\.]{8,}['"]/i, severity: "high", rule: "secret-token" },
    { pattern: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/, severity: "critical", rule: "private-key" },
    { pattern: /ghp_[A-Za-z0-9_]{36,}/, severity: "high", rule: "github-token" },
    { pattern: /sk-[A-Za-z0-9_]{32,}/, severity: "high", rule: "openai-key" },
    { pattern: /(?:password|passwd)['"]?\s*[:=]\s*['"][^'"]{8,}['"]/i, severity: "high", rule: "password" },
    { pattern: /AKIA[0-9A-Z]{16}/, severity: "high", rule: "aws-key" },
  ]

  const scanContent = Effect.fn("SecurityScanner.scanContent")(function* (path: string, content: string) {
    const findings: Finding[] = []

    for (const { pattern, severity, rule } of SECRET_PATTERNS) {
      let match: RegExpExecArray | null
      const re = new RegExp(pattern.source, pattern.flags + "g")
      while ((match = re.exec(content)) !== null) {
        const lineNumber = content.substring(0, match.index).split("\n").length
        findings.push({
          file: path,
          line: lineNumber,
          message: `Possible ${rule} detected`,
          severity,
          rule: `secret-${rule}`,
        })
      }
    }

    return findings
  })

  const readDirSafe = (fs: FileSystem.FileSystem, directory: string): Effect.Effect<string[]> =>
    Effect.suspend(() => {
      try {
        return (fs as any).readdir(directory).then(
          (entries: string[]) =>
            entries.filter(
              (name: string) =>
                !name.startsWith(".") &&
                !name.startsWith("node_modules") &&
                !name.startsWith("dist") &&
                !name.startsWith("build") &&
                !name.startsWith(".git") &&
                (name.endsWith(".ts") || name.endsWith(".js") || name.endsWith(".env") || name.endsWith(".json") || name.endsWith(".yaml") || name.endsWith(".yml")),
            ),
          () => [] as string[],
        )
      } catch {
        return Promise.resolve([] as string[])
      }
    })

  export const layer: Layer.Layer<Service, never, FileSystem.FileSystem> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem

      return Service.of({
        scan: Effect.fn("SecurityScanner.scan")(function* (directory: string) {
          const findings: Finding[] = []
          const files = yield* readDirSafe(fs, directory)

          for (const name of files) {
            const filePath = `${directory}/${name}`
            const content = yield* fs.readFileString(filePath).pipe(Effect.catch(() => Effect.succeed("")))
            const fileFindings = yield* scanContent(name, content)
            findings.push(...fileFindings)
          }

          return {
            findings,
            summary: {
              total: findings.length,
              critical: findings.filter((f) => f.severity === "critical").length,
              high: findings.filter((f) => f.severity === "high").length,
              medium: findings.filter((f) => f.severity === "medium").length,
              low: findings.filter((f) => f.severity === "low").length,
            },
          } as SecurityReport
        }),

        scanFile: Effect.fn("SecurityScanner.scanFile")(function* (path: string, content: string) {
          return yield* scanContent(path, content)
        }),
      })
    }),
  )
}
