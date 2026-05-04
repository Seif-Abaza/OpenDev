import { Effect, Layer, Context } from "effect"
import type { CritiqueReport, Improvement } from "./types"
import { Optimizer } from "@/learning/optimizer"
import { AutoSkillGenerator } from "@/skill/auto-generator"
import { Log } from "@/util/log"

export namespace Improve {
  const log = Log.create({ service: "reflection.improve" })

  export interface Interface {
    readonly suggest: (critique: CritiqueReport) => Effect.Effect<Improvement[]>
    readonly apply: (improvement: Improvement) => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/Improve") {}

  export const layer: Layer.Layer<Service, never, Optimizer.Service | AutoSkillGenerator.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const optimizer = yield* Optimizer.Service
      const skillGen = yield* AutoSkillGenerator.Service

      return Service.of({
        suggest: Effect.fn("Improve.suggest")(function* (critique: CritiqueReport) {
          const suggestions: Improvement[] = []

          if (critique.toolSuccessRate < 0.7) {
            suggestions.push({
              id: `imp_${Date.now()}_1`,
              type: "weight-adjust",
              description: "Reduce routing weight for underperforming routes",
              priority: "high",
              impact: 0.7,
            })
          }

          if (critique.improvementAreas.includes("high-latency")) {
            suggestions.push({
              id: `imp_${Date.now()}_2`,
              type: "routing-change",
              description: "Prefer faster models for high-latency routes",
              priority: "medium",
              impact: 0.5,
            })
          }

          if (critique.errorCount > 0) {
            const candidates = yield* skillGen.analyze()
            if (candidates.length > 0) {
              suggestions.push({
                id: `imp_${Date.now()}_3`,
                type: "skill-create",
                description: `Auto-generate skill from ${candidates.length} candidate patterns`,
                priority: "medium",
                impact: 0.6,
              })
            }
          }

          return suggestions
        }),

        apply: Effect.fn("Improve.apply")(function* (improvement: Improvement) {
          log.info("applying improvement", {
            type: improvement.type,
            description: improvement.description,
          })
        }),
      })
    }),
  )
}
