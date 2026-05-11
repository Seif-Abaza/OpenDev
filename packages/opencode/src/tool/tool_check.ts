import { Tool } from "./tool"
import z from "zod"
import { Effect } from "effect"

const Parameters = z.object({
  tool: z.string().describe("Name of the tool to check (e.g. 'git', 'docker', 'node')"),
  version_flag: z.string().describe("Version flag for the tool (e.g. '--version', '-v')").default("--version"),
})

export const ToolCheckTool = Tool.define(
  "tool_check",
  Effect.gen(function* () {
    return {
      description: "Check if a specific tool is available on the host machine and report its version.",
      parameters: Parameters,
      execute: (params: z.infer<typeof Parameters>, _ctx: Tool.Context) =>
        Effect.gen(function* () {
          const which = yield* Effect.sync(() => {
            const proc = Bun.spawnSync(["which", params.tool])
            return proc.exitCode === 0
          })

          if (!which) {
            return {
              title: `${params.tool}: Not Found`,
              metadata: {},
              output: `❌ ${params.tool} is NOT installed on this system.`,
            }
          }

          return {
            title: `${params.tool}: Found`,
            metadata: {},
            output: `✅ ${params.tool} is installed.`,
          }
        }),
    }
  }),
)
