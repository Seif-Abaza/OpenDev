import { Effect, Layer, Context } from "effect"
import { MemoryStore } from "@/memory/store"
import type { MemoryEntry } from "@/memory/types"
import { Skill } from "./index"
import { Log } from "@/util/log"

export namespace AutoSkillGenerator {
  const log = Log.create({ service: "skill.auto-generator" })

  export interface SkillCandidate {
    readonly pattern: string
    readonly frequency: number
    readonly successRate: number
    readonly confidence: number
    readonly routeKind: string
  }

  export interface Interface {
    readonly analyze: () => Effect.Effect<SkillCandidate[]>
    readonly generate: (candidate: SkillCandidate) => Effect.Effect<Skill.Info | undefined>
    readonly reject: (candidate: SkillCandidate) => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/AutoSkillGenerator") {}

  const MIN_FREQUENCY = 5
  const MIN_SUCCESS_RATE = 0.7
  const MAX_AUTO_SKILLS = 50
  const CONFIDENCE_THRESHOLD = 0.6

  const hashSignature = (pattern: string): string => {
    let hash = 0
    for (let i = 0; i < pattern.length; i++) {
      const char = pattern.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash |= 0
    }
    return `sig_${Math.abs(hash).toString(36)}`
  }

  export const layer: Layer.Layer<Service, never, MemoryStore.Service | Skill.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const store = yield* MemoryStore.Service
      const skillService = yield* Skill.Service
      const generatedSignatures = new Set<string>()

      return Service.of({
        analyze: Effect.fn("AutoSkillGenerator.analyze")(function* () {
          const allEntries = yield* store.all()
          if (allEntries.length < MIN_FREQUENCY) return []

          const byRoute = new Map<string, MemoryEntry[]>()
          for (const entry of allEntries) {
            const arr = byRoute.get(entry.route) ?? []
            arr.push(entry)
            byRoute.set(entry.route, arr)
          }

          const candidates: SkillCandidate[] = []

          for (const [route, entries] of byRoute) {
            if (entries.length < MIN_FREQUENCY) continue

            const successes = entries.filter((e) => e.success)
            const successRate = successes.length / entries.length
            if (successRate < MIN_SUCCESS_RATE) continue

            const capabilities = new Set(entries.flatMap((e) => e.capabilities))
            const capPattern = [...capabilities].sort().join(",")
            const signature = hashSignature(capPattern)

            if (generatedSignatures.has(signature)) continue

            const latencies = entries.map((e) => e.latency ?? 0).filter(Boolean)
            const avgLatency = latencies.length > 0
              ? latencies.reduce((a, b) => a + b, 0) / latencies.length
              : 0
            const variance = latencies.length > 0
              ? latencies.reduce((sum, l) => sum + (l - avgLatency) ** 2, 0) / latencies.length
              : 0

            const stdDev = Math.sqrt(variance)
            const lowVariance = stdDev < avgLatency * 0.5 || avgLatency === 0
            if (!lowVariance) continue

            const confidence = Math.min(1, (entries.length / 100) * 0.5 + successRate * 0.5)
            if (confidence < CONFIDENCE_THRESHOLD) continue

            candidates.push({
              pattern: capPattern,
              frequency: entries.length,
              successRate,
              confidence,
              routeKind: route,
            })
          }

          return candidates
        }),

        generate: Effect.fn("AutoSkillGenerator.generate")(function* (candidate: SkillCandidate) {
          const existing = yield* skillService.all()
          const autoSkills = existing.filter((s) => s.name.startsWith("auto-"))
          if (autoSkills.length >= MAX_AUTO_SKILLS) {
            log.warn("max auto skills reached", { count: MAX_AUTO_SKILLS })
            return undefined
          }

          const signature = hashSignature(candidate.pattern)
          if (generatedSignatures.has(signature)) return undefined

          const skillName = `auto-${candidate.routeKind}-${candidate.pattern.slice(0, 20).replace(/[^a-zA-Z0-9]/g, "-")}`

          const info: Skill.Info = {
            name: skillName,
            description: `Auto-generated skill for ${candidate.routeKind} tasks. Success rate: ${(candidate.successRate * 100).toFixed(0)}%, confidence: ${(candidate.confidence * 100).toFixed(0)}%`,
            location: `memory://auto-skills/${signature}`,
            content: `# ${skillName}\n\nAuto-generated capability pattern:\n- Route: ${candidate.routeKind}\n- Capabilities: ${candidate.pattern}\n- Frequency: ${candidate.frequency}\n- Success Rate: ${(candidate.successRate * 100).toFixed(0)}%\n`,
          }

          generatedSignatures.add(signature)
          log.info("generated skill", { name: skillName, confidence: candidate.confidence })

          return info
        }),

        reject: Effect.fn("AutoSkillGenerator.reject")(function* () {
          yield* Effect.sync(() => log.info("rejected skill candidate"))
        }),
      })
    }),
  )
}

