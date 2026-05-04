import { Context, Effect, Layer } from "effect"
import { makeRuntime } from "@/effect/run-service"
import { CorrectionEntry, CorrectionIndex, type CorrectionStats } from "./schema"
import { Global } from "@/global"
import path from "path"

import * as fs from "fs/promises"

const MEMORY_DIR = "correction-memory"
const INDEX_FILE = "index.json"
const ENTRIES_DIR = "entries"
const STATS_FILE = "stats.json"

export interface CorrectionMemoryQuery {
  vulnerabilityType?: string
  severity?: string
  fileType?: string
  module?: string
  outcome?: string
  limit?: number
}

export namespace CorrectionMemory {
  const recordLock: { promise: Promise<void>; resolve: () => void }[] = []

  async function acquireLock(): Promise<() => void> {
    let resolve: () => void
    const promise = new Promise<void>((r) => {
      resolve = r
    })
    const entry = { promise, resolve: resolve! }
    recordLock.push(entry)
    if (recordLock.length === 1) {
      entry.resolve()
    }
    await entry.promise
    return () => {
      const idx = recordLock.indexOf(entry)
      if (idx >= 0) recordLock.splice(idx, 1)
      if (recordLock.length > 0) {
        recordLock[0].resolve()
      }
    }
  }

  export interface Interface {
    readonly record: (entry: CorrectionEntry) => Effect.Effect<void>
    readonly query: (input: CorrectionMemoryQuery) => Effect.Effect<CorrectionEntry[]>
    readonly search: (text: string, limit?: number) => Effect.Effect<CorrectionEntry[]>
    readonly stats: () => Effect.Effect<CorrectionStats>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CorrectionMemory") {}

  function memoryDir(): string {
    return path.join(Global.Path.data, MEMORY_DIR)
  }

  function entryPath(id: string): string {
    return path.join(memoryDir(), ENTRIES_DIR, `corr_${id}.json`)
  }

  const emptyIndex: CorrectionIndex = {
    byType: {},
    bySeverity: {},
    byModule: {},
    byFileType: {},
    byOutcome: {},
  }

  const emptyStats: CorrectionStats = {
    totalEntries: 0,
    byType: {},
    byOutcome: {},
    avgIterations: 0,
  }

  async function readJSON<T>(filePath: string, fallback: T): Promise<T> {
    try {
      const data = await fs.readFile(filePath, "utf-8")
      return JSON.parse(data) as T
    } catch {
      return fallback
    }
  }

  async function atomicWrite(filePath: string, data: unknown): Promise<void> {
    const tmp = filePath + ".tmp"
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf-8")
    await fs.rename(tmp, filePath)
  }

  async function readAllEntries(ids: string[]): Promise<CorrectionEntry[]> {
    const results = await Promise.all(
      ids.map(async (id) => {
        try {
          const data = await fs.readFile(entryPath(id), "utf-8")
          return CorrectionEntry.parse(JSON.parse(data))
        } catch {
          return null
        }
      }),
    )
    return results.filter((e): e is CorrectionEntry => e !== null)
  }

  async function scanAllEntries(): Promise<CorrectionEntry[]> {
    const dirPath = path.join(memoryDir(), ENTRIES_DIR)
    try {
      const files = await fs.readdir(dirPath)
      const entries: CorrectionEntry[] = []
      for (const file of files) {
        if (!file.startsWith("corr_") || !file.endsWith(".json")) continue
        try {
          const data = await fs.readFile(path.join(dirPath, file), "utf-8")
          entries.push(CorrectionEntry.parse(JSON.parse(data)))
        } catch {
          // skip corrupted entries
        }
      }
      return entries
    } catch {
      return []
    }
  }

  function addToIndex(index: CorrectionIndex, entry: CorrectionEntry): CorrectionIndex {
    const id = entry.id
    const add = (map: Record<string, string[]>, key: string) => {
      if (!map[key]) map[key] = []
      if (!map[key].includes(id)) map[key].push(id)
    }
    add(index.byType, entry.vulnerability.type)
    add(index.bySeverity, entry.vulnerability.severity)
    add(index.byModule, entry.module)
    add(index.byFileType, entry.fileType)
    add(index.byOutcome, entry.outcome)
    return index
  }

  export const layer = Layer.effect(
    Service,
    Effect.gen(function* () {
      const dir = memoryDir()
      yield* Effect.promise(() => fs.mkdir(path.join(dir, ENTRIES_DIR), { recursive: true }))

      const record = Effect.fn("CorrectionMemory.record")(function* (entry: CorrectionEntry) {
        const release = yield* Effect.promise(() => acquireLock())
        yield* Effect.promise(async () => {
          try {
            const ep = entryPath(entry.id)
            await atomicWrite(ep, entry)

            const [index, stats] = await Promise.all([
              readJSON<CorrectionIndex>(path.join(dir, INDEX_FILE), { ...emptyIndex }),
              readJSON<CorrectionStats>(path.join(dir, STATS_FILE), { ...emptyStats }),
            ])

            addToIndex(index, entry)
            await atomicWrite(path.join(dir, INDEX_FILE), index)

            stats.totalEntries++
            stats.byType[entry.vulnerability.type] = (stats.byType[entry.vulnerability.type] ?? 0) + 1
            stats.byOutcome[entry.outcome] = (stats.byOutcome[entry.outcome] ?? 0) + 1
            const all = await scanAllEntries()
            stats.avgIterations = all.length > 0 ? all.reduce((s, e) => s + e.iterationCount, 0) / all.length : 0
            await atomicWrite(path.join(dir, STATS_FILE), stats)
          } finally {
            release()
          }
        })
      })

      const query = Effect.fn("CorrectionMemory.query")(function* (input: CorrectionMemoryQuery) {
        const ids = yield* Effect.promise(async () => {
          const index = await readJSON<CorrectionIndex>(path.join(dir, INDEX_FILE), { ...emptyIndex })
          let sets: Set<string>[] = []

          if (input.vulnerabilityType) sets.push(new Set(index.byType[input.vulnerabilityType] ?? []))
          if (input.severity) sets.push(new Set(index.bySeverity[input.severity] ?? []))
          if (input.fileType) sets.push(new Set(index.byFileType[input.fileType] ?? []))
          if (input.module) sets.push(new Set(index.byModule[input.module] ?? []))
          if (input.outcome) sets.push(new Set(index.byOutcome[input.outcome] ?? []))

          if (sets.length === 0) {
            const all = await scanAllEntries()
            return all.map((e) => e.id)
          }

          const intersection = sets.reduce((acc, s) => {
            if (acc.size === 0) return s
            return new Set([...acc].filter((x) => s.has(x)))
          }, new Set<string>())

          return [...intersection]
        })

        const entries = yield* Effect.promise(() => readAllEntries(ids))
        const sorted = entries.sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
        const limit = input.limit ?? 10
        return sorted.slice(0, limit)
      })

      const search = Effect.fn("CorrectionMemory.search")(function* (text: string, limit?: number) {
        const all = yield* Effect.promise(() => scanAllEntries())
        const lower = text.toLowerCase()
        const matched = all.filter(
          (e) =>
            e.originalCode.toLowerCase().includes(lower) ||
            e.fixedCode.toLowerCase().includes(lower) ||
            e.vulnerability.type.toLowerCase().includes(lower) ||
            e.fixStrategy.toLowerCase().includes(lower),
        )
        const sorted = matched.sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
        return sorted.slice(0, limit ?? 10)
      })

      const stats = Effect.fn("CorrectionMemory.stats")(function* () {
        return yield* Effect.promise(() => readJSON<CorrectionStats>(path.join(dir, STATS_FILE), { ...emptyStats }))
      })

      return Service.of({ record, query, search, stats })
    }),
  )

  export const defaultLayer = layer

  const { runPromise } = makeRuntime(Service, defaultLayer)

  export async function record(entry: CorrectionEntry) {
    return runPromise((svc) => svc.record(entry))
  }

  export async function query(input: CorrectionMemoryQuery) {
    return runPromise((svc) => svc.query(input))
  }

  export async function search(text: string, limit?: number) {
    return runPromise((svc) => svc.search(text, limit))
  }
}
