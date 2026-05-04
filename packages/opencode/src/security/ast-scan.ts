import { Effect, Layer, Context } from "effect"
import type { AstFinding } from "./types"
import type { Severity } from "./types"
import { Log } from "@/util/log"

export namespace AstScanner {
  const log = Log.create({ service: "security.ast-scan" })

  export interface Interface {
    readonly scan: (source: string, file?: string) => Effect.Effect<AstFinding[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/AstScanner") {}

  const VULNERABLE_PATTERNS: { pattern: RegExp; kind: string; message: string; severity: Severity }[] = [
    { pattern: /eval\s*\(/, kind: "eval", message: "eval() can lead to code injection", severity: "high" },
    { pattern: /innerHTML\s*=/, kind: "innerHTML", message: "innerHTML can lead to XSS", severity: "high" },
    { pattern: /Function\s*\(/, kind: "function-ctor", message: "Function constructor can lead to code injection", severity: "high" },
    { pattern: /child_process/, kind: "child-process", message: "Child process execution detected", severity: "medium" },
    { pattern: /exec\s*\(/, kind: "exec", message: "Potential command injection", severity: "high" },
    { pattern: /document\.write\s*\(/, kind: "document-write", message: "document.write can lead to XSS", severity: "medium" },
    { pattern: /setTimeout\s*\(\s*["'`]/, kind: "setTimeout-string", message: "setTimeout with string argument can lead to code injection", severity: "medium" },
    { pattern: /new\s+Function\s*\(/, kind: "new-function", message: "new Function() can lead to code injection", severity: "high" },
  ]

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        scan: Effect.fn("AstScanner.scan")(function* (source: string, file?: string) {
          const findings: AstFinding[] = []
          const lines = source.split("\n")

          for (const { pattern, kind, message, severity } of VULNERABLE_PATTERNS) {
            let match: RegExpExecArray | null
            const re = new RegExp(pattern.source, "g")

            while ((match = re.exec(source)) !== null) {
              const lineNum = source.substring(0, match.index).split("\n").length
              const col = match.index - lines.slice(0, lineNum - 1).join("\n").length - (lineNum > 1 ? 1 : 0)

              findings.push({
                file: file ?? "<unknown>",
                line: lineNum,
                column: Math.max(0, col),
                kind,
                message,
                severity,
              })
            }
          }

          return findings
        }),
      }),
    ),
  )
}
