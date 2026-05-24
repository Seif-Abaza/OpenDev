/**
 * OpenDev MCP Readiness Checker
 *
 * Implements strict check-mcp-readiness protocol with graceful degradation:
 * - If allowedTools is empty/undefined → skip MCP check entirely
 * - If a tool is marked required → fail-fast on [MCP_FAILURE]
 * - If a tool is optional → warn and proceed
 *
 * Runtime: Bun | Concurrency: Effect.ts | Isolation: Memfs
 */

import { Effect, Layer, Context } from "effect"
import { Log } from "@/util/log"
import { MCP } from "@/mcp"
import { OpenDevConfig } from "@/opendev/config"
import type { MCPReadinessResult, TaskSpecification } from "@/opendev/types"

export namespace MCPReadiness {
  const log = Log.create({ service: "opendev.mcp-readiness" })

  // ───────────────────────────────────────────────────────────
  // SERVICE INTERFACE
  // ───────────────────────────────────────────────────────────

  export interface Interface {
    /**
     * Check MCP readiness for a given task specification.
     *
     * - No allowedTools → returns ready immediately (pure code gen)
     * - All required tools available → returns ready
     * - Missing required tools → returns not-ready with [MCP_FAILURE]
     * - Missing optional tools → returns ready with warnings
     */
    readonly check: (task: TaskSpecification, timeoutMs?: number) => Effect.Effect<MCPReadinessResult>

    /**
     * Quick check: is the MCP subsystem healthy enough for tool-dependent tasks?
     */
    readonly ping: Effect.Effect<boolean>
  }

  export class Service extends Context.Service<Service, Interface>()("@opendev/MCPReadiness") {}

  // ───────────────────────────────────────────────────────────
  // LAYER
  // ───────────────────────────────────────────────────────────

  export const layer = Layer.effect(
    Service,
    Effect.gen(function* () {
      const mcp = yield* MCP.Service
      const config = yield* OpenDevConfig.Service

      const check: Interface["check"] = Effect.fn("MCPReadiness.check")(function* (
        task: TaskSpecification,
        timeoutMs?: number,
      ) {
        const timeout = timeoutMs ?? 5000

        // If no tools specified, skip check entirely (pure code gen task)
        if (!task.allowedTools || task.allowedTools.length === 0) {
          return {
            ready: true,
            available: [],
            missing: [],
            failed: [],
            details: { info: "No MCP tools required for this task" },
          } satisfies MCPReadinessResult
        }

        // Get current MCP status
        const mcpStatus = yield* mcp.status().pipe(
          Effect.timeout(timeout),
          Effect.catch((err) => Effect.succeed({} as Record<string, any>)),
        )

        const available: string[] = []
        const missing: string[] = []
        const failed: string[] = []
        const details: Record<string, string> = {}

        for (const requirement of task.allowedTools) {
          // Check if this tool is available in connected MCP servers
          const serverEntries = Object.entries(mcpStatus)
          const found = serverEntries.find(
            ([serverName, status]) => status.status === "connected" && serverName.includes(requirement.name),
          )

          if (found) {
            available.push(requirement.name)
            details[requirement.name] = `available via server: ${found[0]}`
          } else {
            // Check if it failed explicitly
            const failedEntry = serverEntries.find(
              ([serverName, status]) => status.status === "failed" && serverName.includes(requirement.name),
            )

            if (failedEntry) {
              failed.push(requirement.name)
              const status = failedEntry[1] as { error?: string; diagnostics?: { category?: string; suggestions?: string[] } }
              const errMsg = status.error ?? "unknown error"
              const diagnostics = status.diagnostics
              let detail = `failed: ${errMsg}`
              if (diagnostics?.category) {
                detail += ` (${diagnostics.category})`
              }
              if (diagnostics?.suggestions && diagnostics.suggestions.length > 0) {
                detail += `. Suggestions: ${diagnostics.suggestions.slice(0, 2).join("; ")}`
              }
              details[requirement.name] = detail
            } else {
              missing.push(requirement.name)
              details[requirement.name] = "not found in any connected MCP server"
            }
          }
        }

        // Determine readiness
        const requiredMissing = task.allowedTools
          .filter((t) => t.required)
          .some((t) => missing.includes(t.name) || failed.includes(t.name))

        if (requiredMissing) {
          const problemList = [...missing, ...failed].join(", ")
          // Build diagnostic messages for each failed requirement
          const failureMessages = failed.map((f) => {
            const msg = details[f] || f
            return `  - ${msg}`
          }).join("\n")
          log.warn("[MCP_FAILURE] Required MCP tools unavailable", {
            problemList,
            details: failureMessages || "none",
          })
          return {
            ready: false,
            available,
            missing,
            failed,
            details,
          } satisfies MCPReadinessResult
        }

        if (missing.length > 0) {
          log.info("MCP tools missing but optional", { missing })
        }

        return {
          ready: true,
          available,
          missing,
          failed,
          details,
        } satisfies MCPReadinessResult
      })

      const ping: Interface["ping"] = Effect.gen(function* () {
        const status = yield* mcp.status().pipe(
          Effect.timeout(3000),
          Effect.catch(() => Effect.succeed({})),
        )
        const connected = Object.values(status).some((s: any) => s?.status === "connected")
        return connected
      })

      return Service.of({ check, ping })
    }),
  )

  export const defaultLayer = layer.pipe(Layer.provide(MCP.defaultLayer), Layer.provide(OpenDevConfig.defaultLayer))
}
