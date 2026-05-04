import { Tool } from "./tool"
import z from "zod"
import { Effect } from "effect"
import { CorrectionMemory } from "@/correction-memory"
import type { CorrectionEntry } from "@/correction-memory/schema"
import DESCRIPTION from "./memory_search.txt"

const Parameters = z.object({
  vulnerability_type: z.string().describe("Filter by vulnerability type (e.g. 'sql_injection', 'xss')").optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).describe("Filter by exact severity level").optional(),
  file_type: z.string().describe("Filter by file extension (e.g. '.ts', '.py')").optional(),
  module: z.string().describe("Filter by module path (e.g. 'src/api')").optional(),
  query: z.string().describe("Full-text search across code and fix descriptions").optional(),
  limit: z.number().int().min(1).max(50).describe("Maximum number of results to return").default(10),
})

export const MemorySearchTool = Tool.define(
  "memory_search",
  Effect.gen(function* () {
    const memory = yield* CorrectionMemory.Service

    return {
      description: DESCRIPTION,
      parameters: Parameters,
      execute: (params: z.infer<typeof Parameters>, _ctx: Tool.Context) =>
        Effect.gen(function* () {
          let entries: CorrectionEntry[]

          if (params.query) {
            entries = yield* memory.search(params.query, params.limit)
          } else {
            entries = yield* memory.query({
              vulnerabilityType: params.vulnerability_type,
              severity: params.severity,
              fileType: params.file_type,
              module: params.module,
              limit: params.limit,
            })
          }

          if (entries.length === 0) {
            return {
              title: "No past corrections found",
              metadata: { count: 0 },
              output: "No matching past corrections found in memory.",
            }
          }

          const output = entries
            .map(
              (e, i) =>
                `[${i + 1}] ${e.vulnerability.type} (${e.vulnerability.severity}) — ${e.module}/${e.fileType}\n` +
                `  Location: ${e.vulnerability.location}\n` +
                `  Fix strategy: ${e.fixStrategy}\n` +
                `  Outcome: ${e.outcome} (${e.iterationCount} iteration(s))\n` +
                `  Original:\n${e.originalCode
                  .split("\n")
                  .map((l) => `    ${l}`)
                  .join("\n")}\n` +
                `  Fixed:\n${e.fixedCode
                  .split("\n")
                  .map((l) => `    ${l}`)
                  .join("\n")}`,
            )
            .join("\n\n")

          return {
            title: `Correction Memory: ${entries.length} past fix(es)`,
            metadata: { count: entries.length },
            output,
          }
        }).pipe(Effect.orDie),
    }
  }),
)
