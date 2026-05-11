import { Tool } from "./tool"
import z from "zod"
import { Effect } from "effect"
import { loadState, persistState } from "@/orchestrator"
import { Phase } from "@/orchestrator/types"
import path from "path"
import fs from "fs"

function makeKV() {
  let cache: Record<string, any> = {}
  let loaded = false
  return {
    get: (key: string, fallback?: any) => {
      if (!loaded) {
        try {
          const kvPath = path.join(process.cwd(), ".opencode", "kv.json")
          cache = JSON.parse(fs.readFileSync(kvPath, "utf-8"))
        } catch {}
        loaded = true
      }
      return key in cache ? cache[key] : fallback
    },
    set: (key: string, value: any) => {
      cache[key] = value
      try {
        const kvPath = path.join(process.cwd(), ".opencode", "kv.json")
        fs.writeFileSync(kvPath, JSON.stringify(cache, null, 2), "utf-8")
      } catch {}
    },
  }
}

const Parameters = z.object({
  action: z.enum(["report", "update_phase", "update_report", "set_active", "reset", "set_plan_path", "set_mode"]).describe("Action to perform on orchestrator state"),
  phase: Phase.optional().describe("Phase number when action is update_phase"),
  report: z.string().optional().describe("State of Play report content when action is update_report"),
  active: z.boolean().optional().describe("Whether orchestrator is active when action is set_active"),
  plan_path: z.string().optional().describe("Path to plan file when action is set_plan_path"),
  mode: z.enum(["plan", "build"]).optional().describe("Orchestrator mode when action is set_mode"),
})

export const OrchestratorStateTool = Tool.define(
  "orchestrator_state",
  Effect.gen(function* () {
    return {
      description: "Report or update the orchestrator pipeline state. Use this to track progress through the 5-phase pipeline.",
      parameters: Parameters,
      execute: (params: z.infer<typeof Parameters>, _ctx: Tool.Context) =>
        Effect.gen(function* () {
          const kv = makeKV()
          const state = loadState(kv)

          switch (params.action) {
            case "report": {
              const statusLines = Object.entries(state.statuses)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([phase, status]) => `  Phase ${phase}: ${status}`)
              const lines = [
                `Orchestrator: ${state.active ? "Active" : "Inactive"}`,
                `Mode: ${state.mode}`,
                `Current Phase: ${state.phase}`,
                ...statusLines,
              ]
              if (state.stateReport) lines.push(`\nState Report:\n${state.stateReport}`)
              if (state.planPath) lines.push(`\nPlan Path: ${state.planPath}`)
              return { title: "Orchestrator State Report", metadata: {}, output: lines.join("\n") }
            }
            case "update_phase": {
              if (!params.phase) {
                return { title: "Error", metadata: {}, output: "phase is required for update_phase action" }
              }
              state.phase = params.phase
              state.statuses = { ...state.statuses, [params.phase]: "active" as const }
              persistState(kv, state)
              return { title: `Phase ${params.phase} Activated`, metadata: {}, output: `Pipeline advanced to Phase ${params.phase}.` }
            }
            case "update_report": {
              if (!params.report) {
                return { title: "Error", metadata: {}, output: "report is required for update_report action" }
              }
              state.stateReport = params.report
              state.statuses = { ...state.statuses, [state.phase]: "completed" as const }
              persistState(kv, state)
              return { title: "State Report Updated", metadata: {}, output: `Phase ${state.phase} report recorded.` }
            }
            case "set_active": {
              state.active = params.active ?? true
              if (state.active) {
                state.phase = "1"
                state.statuses = { "1": "active" as const }
                state.mode = "plan"
              }
              persistState(kv, state)
              return { title: state.active ? "Orchestrator Activated" : "Orchestrator Deactivated", metadata: {}, output: `Orchestrator is now ${state.active ? "active" : "inactive"}.` }
            }
            case "reset": {
              state.phase = "1"
              state.statuses = {}
              state.mode = "plan"
              state.active = false
              state.stateReport = undefined
              state.planPath = undefined
              persistState(kv, state)
              return { title: "Orchestrator Reset", metadata: {}, output: "Orchestrator state has been reset." }
            }
            case "set_plan_path": {
              if (!params.plan_path) {
                return { title: "Error", metadata: {}, output: "plan_path is required for set_plan_path action" }
              }
              state.planPath = params.plan_path
              state.statuses = { ...state.statuses, "4": "completed" as const }
              persistState(kv, state)
              return { title: "Plan Path Recorded", metadata: {}, output: `Plan written to ${params.plan_path}` }
            }
            case "set_mode": {
              if (!params.mode) {
                return { title: "Error", metadata: {}, output: "mode is required for set_mode action" }
              }
              state.mode = params.mode
              if (params.mode === "build") {
                state.phase = "complete"
                state.statuses = { ...state.statuses, "5": "completed" as const }
              }
              persistState(kv, state)
              return { title: `Mode Switched to ${params.mode}`, metadata: {}, output: `Orchestrator mode is now ${params.mode}.` }
            }
            default: {
              return { title: "Unknown Action", metadata: {}, output: `Unknown action: ${params.action}` }
            }
          }
        }),
    }
  }),
)
