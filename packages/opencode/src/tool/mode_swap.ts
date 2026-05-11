import { Tool } from "./tool"
import z from "zod"
import { Effect } from "effect"
import { Question } from "../question"
import { Session } from "../session"
import { MessageV2 } from "../session/message-v2"
import { Provider } from "../provider/provider"
import { Instance } from "../project/instance"
import { type SessionID, MessageID, PartID } from "../session/schema"
import { setOrchestratorMode } from "@/orchestrator"
import path from "path"
import fs from "fs"
import DESCRIPTION from "./mode-swap.txt"

function getLastModel(sessionID: SessionID) {
  for (const item of MessageV2.stream(sessionID)) {
    if (item.info.role === "user" && item.info.model) return item.info.model
  }
  return undefined
}

function kv() {
  let cache: Record<string, any> = {}
  try {
    const kvPath = path.join(process.cwd(), ".opencode", "kv.json")
    cache = JSON.parse(fs.readFileSync(kvPath, "utf-8"))
  } catch {}
  return {
    get: (key: string, fallback?: any) => (key in cache ? cache[key] : fallback),
    set: (key: string, value: any) => {
      cache[key] = value
      try {
        const kvPath = path.join(process.cwd(), ".opencode", "kv.json")
        fs.writeFileSync(kvPath, JSON.stringify(cache, null, 2), "utf-8")
      } catch {}
    },
  }
}

export const ModeSwapTool = Tool.define(
  "mode_swap",
  Effect.gen(function* () {
    const session = yield* Session.Service
    const question = yield* Question.Service
    const provider = yield* Provider.Service

    return {
      description: DESCRIPTION,
      parameters: z.object({
        plan_path: z.string().optional().describe("Path to the plan file that was created"),
      }),
      execute: (params: { plan_path?: string }, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const info = yield* session.get(ctx.sessionID)
          const plan = params.plan_path ?? Session.plan(info)
          const planRel = path.relative(Instance.worktree, plan)

          const answers = yield* question.ask({
            sessionID: ctx.sessionID,
            questions: [
              {
                question: `Plan at ${planRel} is complete. Would you like to switch to the build agent and start implementing?`,
                header: "Build Agent",
                custom: false,
                options: [
                  { label: "Yes", description: "Switch to build agent and start implementing the plan" },
                  { label: "No", description: "Stay in planning mode to continue refining" },
                ],
              },
            ],
            tool: ctx.callID ? { messageID: ctx.messageID, callID: ctx.callID } : undefined,
          })

          if (answers[0]?.[0] === "No") yield* new Question.RejectedError()

          const model = getLastModel(ctx.sessionID) ?? (yield* provider.defaultModel())

          const msg: MessageV2.User = {
            id: MessageID.ascending(),
            sessionID: ctx.sessionID,
            role: "user",
            time: { created: Date.now() },
            agent: "build",
            model,
          }
          yield* session.updateMessage(msg)
          yield* session.updatePart({
            id: PartID.ascending(),
            messageID: msg.id,
            sessionID: ctx.sessionID,
            type: "text",
            text: `The plan at ${planRel} has been approved, you can now edit files. Execute the plan`,
            synthetic: true,
          } satisfies MessageV2.TextPart)

          setOrchestratorMode(kv(), "build")

          return {
            title: "Switching to build agent",
            output: "User approved switching to build agent. Wait for further instructions.",
            metadata: {},
          }
        }).pipe(Effect.orDie),
    }
  }),
)
