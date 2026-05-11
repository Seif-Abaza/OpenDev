import { Effect, Layer, Context } from "effect"
import type { CorrectionEntry, CorrectionIndex, CorrectionStats } from "./schema"
import { Log } from "@/util/log"

export namespace CorrectionMemory {
  const log = Log.create({ service: "correction-memory" })

  export interface Interface {
    readonly record: (entry: CorrectionEntry) => Effect.Effect<void>
    readonly query: (input: {
      vulnerabilityType?: string
      severity?: string
      fileType?: string
      module?: string
      outcome?: string
      limit?: number
    }) => Effect.Effect<CorrectionEntry[]>
    readonly search: (text: string, limit?: number) => Effect.Effect<CorrectionEntry[]>
    readonly stats: () => Effect.Effect<CorrectionStats>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CorrectionMemory") {}

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() => {
      const entries: CorrectionEntry[] = []
      const index: CorrectionIndex = {
        byType: {},
        bySeverity: {},
        byModule: {},
        byFileType: {},
        byOutcome: {},
      }

      const indexEntry = (entry: CorrectionEntry) => {
        const id = entry.id
        const keyMap: Record<string, string> = {
          byType: entry.vulnerability.type,
          bySeverity: entry.vulnerability.severity,
          byModule: entry.module,
          byFileType: entry.fileType,
          byOutcome: entry.outcome,
        }
        for (const [idx, key] of Object.entries(keyMap)) {
          const arr = index[idx as keyof CorrectionIndex] as Record<string, string[]>
          if (!arr[key]) arr[key] = []
          if (!arr[key].includes(id)) arr[key].push(id)
        }
      }

      return Service.of({
        record: Effect.fn("CorrectionMemory.record")(function* (entry: CorrectionEntry) {
          entries.push(entry)
          indexEntry(entry)
        }),

        query: Effect.fn("CorrectionMemory.query")(function* (input) {
          const limit = input.limit ?? 10
          let ids: Set<string> | undefined

          if (input.vulnerabilityType) {
            const matched = new Set(index.byType[input.vulnerabilityType] ?? [])
            ids = ids === undefined ? matched : ids.intersection(matched)
          }
          if (input.severity) {
            const matched = new Set(index.bySeverity[input.severity] ?? [])
            ids = ids === undefined ? matched : ids.intersection(matched)
          }
          if (input.module) {
            const matched = new Set(index.byModule[input.module] ?? [])
            ids = ids === undefined ? matched : ids.intersection(matched)
          }
          if (input.fileType) {
            const matched = new Set(index.byFileType[input.fileType] ?? [])
            ids = ids === undefined ? matched : ids.intersection(matched)
          }
          if (input.outcome) {
            const matched = new Set(index.byOutcome[input.outcome] ?? [])
            ids = ids === undefined ? matched : ids.intersection(matched)
          }

          if (ids === undefined) return entries.slice(-limit)
          return entries.filter((e) => ids!.has(e.id)).slice(-limit)
        }),

        search: Effect.fn("CorrectionMemory.search")(function* (text: string, limit = 10) {
          const lower = text.toLowerCase()
          return entries
            .filter(
              (e) =>
                e.originalCode.toLowerCase().includes(lower) ||
                e.fixedCode.toLowerCase().includes(lower) ||
                e.vulnerability.type.toLowerCase().includes(lower) ||
                e.fixStrategy.toLowerCase().includes(lower),
            )
            .slice(-limit)
        }),

        stats: Effect.fn("CorrectionMemory.stats")(function* () {
          const byType: Record<string, number> = {}
          const byOutcome: Record<string, number> = {}
          let totalIterations = 0

          for (const e of entries) {
            byType[e.vulnerability.type] = (byType[e.vulnerability.type] ?? 0) + 1
            byOutcome[e.outcome] = (byOutcome[e.outcome] ?? 0) + 1
            totalIterations += e.iterationCount
          }

          return {
            totalEntries: entries.length,
            byType,
            byOutcome,
            avgIterations: entries.length > 0 ? totalIterations / entries.length : 0,
          }
        }),
      })
    }),
  )
}
