import { Effect, Layer, Context } from "effect"
import type { MemoryEntry, MemoryStats } from "./types"
import { Log } from "@/util/log"

export namespace MemoryStore {
  const log = Log.create({ service: "memory.store" })

  export interface Interface {
    readonly record: (entry: Omit<MemoryEntry, "id" | "time_created">) => Effect.Effect<void>
    readonly queryByRoute: (kind: string) => Effect.Effect<MemoryEntry[]>
    readonly queryByHash: (hash: string) => Effect.Effect<MemoryEntry | undefined>
    readonly stats: () => Effect.Effect<MemoryStats>
    readonly prune: () => Effect.Effect<void>
    readonly all: () => Effect.Effect<MemoryEntry[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/MemoryStore") {}

  const MAX_ENTRIES = 10000
  const PRUNE_INTERVAL = 100

  let insertCount = 0

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() => {
      const entries: MemoryEntry[] = []

      return Service.of({
        record: Effect.fn("MemoryStore.record")(function* (entry) {
          const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
          entries.push({
            ...entry,
            id,
            time_created: Date.now(),
          })

          insertCount++
          if (insertCount >= PRUNE_INTERVAL) {
            insertCount = 0
            if (entries.length > MAX_ENTRIES) {
              entries.splice(0, entries.length - MAX_ENTRIES)
            }
          }
        }),

        queryByRoute: Effect.fn("MemoryStore.queryByRoute")(function* (kind: string) {
          return entries.filter((e) => e.route === kind).slice(-100)
        }),

        queryByHash: Effect.fn("MemoryStore.queryByHash")(function* (hash: string) {
          return entries.find((e) => e.input_hash === hash)
        }),

        stats: Effect.fn("MemoryStore.stats")(function* () {
          const total = entries.length
          const byRoute: Record<string, number> = {}
          let totalLatency = 0
          let latencyCount = 0
          let totalCost = 0
          let costCount = 0
          let successes = 0

          for (const e of entries) {
            byRoute[e.route] = (byRoute[e.route] ?? 0) + 1
            if (e.latency !== undefined) {
              totalLatency += e.latency
              latencyCount++
            }
            if (e.token_cost !== undefined) {
              totalCost += e.token_cost
              costCount++
            }
            if (e.success) successes++
          }

          return {
            total,
            byRoute,
            avgLatency: latencyCount > 0 ? totalLatency / latencyCount : undefined,
            avgCost: costCount > 0 ? totalCost / costCount : undefined,
            successRate: total > 0 ? successes / total : 0,
          } as MemoryStats
        }),

        prune: Effect.fn("MemoryStore.prune")(function* () {
          if (entries.length > MAX_ENTRIES) {
            entries.splice(0, entries.length - MAX_ENTRIES)
          }
        }),

        all: Effect.fn("MemoryStore.all")(function* () {
          return [...entries]
        }),
      })
    }),
  )
}
