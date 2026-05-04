import { Effect, Layer, Context } from "effect"
import type { CritiqueReport } from "./types"
import { MemoryStore } from "@/memory/store"
import { Log } from "@/util/log"

export namespace Critique {
  const log = Log.create({ service: "reflection.critique" })

  export interface Interface {
    readonly analyze: (sessionId: string) => Effect.Effect<CritiqueReport>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/Critique") {}

  export const layer: Layer.Layer<Service, never, MemoryStore.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service

      return Service.of({
        analyze: Effect.fn("Critique.analyze")(function* (sessionId: string) {
          const entries = yield* store.all()
          const sessionEntries = entries.filter((e) => e.id === sessionId)
          const recentEntries = entries.slice(-50)

          const total = recentEntries.length
          const successes = recentEntries.filter((e) => e.success)
          const successRate = total > 0 ? successes.length / total : 0

          const totalLatency = recentEntries.reduce((sum, e) => sum + (e.latency ?? 0), 0)
          const errors = recentEntries.filter((e) => !e.success)

          const errorKinds = [...new Set(errors.map((e) => e.route))]

          const errorTypes = errorKinds.length > 0 ? errorKinds : ["none"]

          const improvementAreas: string[] = []
          if (successRate < 0.7) improvementAreas.push("low-success-rate")
          if (totalLatency / Math.max(1, total) > 30000) improvementAreas.push("high-latency")
          if (errorKinds.length > 3) improvementAreas.push("frequent-errors")

          return {
            sessionId,
            toolCallCount: total,
            toolSuccessRate: Math.round(successRate * 100) / 100,
            totalLatency,
            errorCount: errors.length,
            errorTypes,
            improvementAreas,
          } as CritiqueReport
        }),
      })
    }),
  )
}
