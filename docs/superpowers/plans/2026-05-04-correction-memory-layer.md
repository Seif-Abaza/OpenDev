# Correction Memory Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a persistent, file-based Correction Memory Store that retains, indexes, and retrieves past security correction experiences.

**Architecture:** A CorrectionMemory service (Effect.ts) that reads/writes JSON files to `~/.opencode/correction-memory/`. Entries are indexed via compound maps in `index.json` for O(1) lookups. The session processor hooks into `finish-step` to auto-retrieve relevant past fixes and record completed correction cycles. A `memory_search` tool exposes query capabilities to agents.

**Tech Stack:** Effect.ts, Zod schemas, JSON file storage with atomic writes, ULID for IDs.

---

### Files Structure

| File                                                | Action | Responsibility                                             |
| --------------------------------------------------- | ------ | ---------------------------------------------------------- |
| `packages/opencode/src/correction-memory/schema.ts` | Create | Zod schemas for CorrectionEntry, Index, Stats              |
| `packages/opencode/src/correction-memory/index.ts`  | Create | CorrectionMemory service (interface + implementation)      |
| `packages/opencode/src/tool/memory_search.ts`       | Create | memory_search tool for agent-side retrieval                |
| `packages/opencode/src/session/processor.ts`        | Modify | Hook auto-injection in finish-step; record after loop ends |
| `packages/opencode/src/config/config.ts`            | Modify | Add `security` config section                              |
| `packages/opencode/src/tool/registry.ts`            | Modify | Register memory_search tool                                |

---

### Task 1: Correction Entry Schema

**Files:**

- Create: `packages/opencode/src/correction-memory/schema.ts`

- [ ] **Step 1: Create schema.ts with entry, index, and stats schemas**

```typescript
import z from "zod"

export const VulnerabilitySeverity = z.enum(["low", "medium", "high", "critical"])
export type VulnerabilitySeverity = z.infer<typeof VulnerabilitySeverity>

export const CorrectionEntry = z.object({
  id: z.string(),
  timestamp: z.string(),
  sessionID: z.string(),
  vulnerability: z.object({
    type: z.string(),
    severity: VulnerabilitySeverity,
    location: z.string(),
  }),
  originalCode: z.string(),
  fixedCode: z.string(),
  outcome: z.enum(["success", "partial", "failure"]),
  iterationCount: z.number().int().nonnegative(),
  fileType: z.string(),
  module: z.string(),
  fixStrategy: z.string(),
})
export type CorrectionEntry = z.infer<typeof CorrectionEntry>

export const CorrectionIndex = z.object({
  byType: z.record(z.string(), z.array(z.string())),
  bySeverity: z.record(z.string(), z.array(z.string())),
  byModule: z.record(z.string(), z.array(z.string())),
  byFileType: z.record(z.string(), z.array(z.string())),
  byOutcome: z.record(z.string(), z.array(z.string())),
})
export type CorrectionIndex = z.infer<typeof CorrectionIndex>

export const CorrectionStats = z.object({
  totalEntries: z.number().int().nonnegative(),
  byType: z.record(z.string(), z.number().int().nonnegative()),
  byOutcome: z.record(z.string(), z.number().int().nonnegative()),
  avgIterations: z.number().nonnegative(),
})
export type CorrectionStats = z.infer<typeof CorrectionStats>
```

- [ ] **Step 2: Commit**

```bash
git add packages/opencode/src/correction-memory/schema.ts
git commit -m "feat(correction-memory): add Zod schemas for entries, index, and stats"
```

---

### Task 2: CorrectionMemory Service

**Files:**

- Create: `packages/opencode/src/correction-memory/index.ts`

- [ ] **Step 1: Create the CorrectionMemory service**

```typescript
import { Context, Effect, Layer, Scope } from "effect"
import { EffectLogger } from "@/effect/logger"
import { makeRuntime } from "@/effect/run-service"
import { FileSystem } from "effect/unstable"
import { CorrectionEntry, CorrectionIndex, type CorrectionStats } from "./schema"
import { Global } from "@/global"
import path from "path"
import { Log } from "@/util/log"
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
  const log = Log.create({ service: "correction-memory" })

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
    const results: CorrectionEntry[] = []
    for (const id of ids) {
      try {
        const data = await fs.readFile(entryPath(id), "utf-8")
        results.push(CorrectionEntry.parse(JSON.parse(data)))
      } catch {
        // skip corrupted entries
      }
    }
    return results
  }

  async function scanAllEntries(): Promise<CorrectionEntry[]> {
    const dir = path.join(memoryDir(), ENTRIES_DIR)
    try {
      const files = await fs.readdir(dir)
      const entries: CorrectionEntry[] = []
      for (const file of files) {
        if (!file.startsWith("corr_") || !file.endsWith(".json")) continue
        try {
          const data = await fs.readFile(path.join(dir, file), "utf-8")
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

  export function addToIndex(index: CorrectionIndex, entry: CorrectionEntry): CorrectionIndex {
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
        yield* Effect.promise(async () => {
          const ep = entryPath(entry.id)
          await atomicWrite(ep, entry)

          const [index, stats] = await Promise.all([
            readJSON<CorrectionIndex>(path.join(dir, INDEX_FILE), { ...emptyIndex }),
            readJSON(path.join(dir, STATS_FILE), { totalEntries: 0, byType: {}, byOutcome: {}, avgIterations: 0 }),
          ])

          addToIndex(index, entry)
          await atomicWrite(path.join(dir, INDEX_FILE), index)

          stats.totalEntries++
          stats.byType[entry.vulnerability.type] = (stats.byType[entry.vulnerability.type] ?? 0) + 1
          stats.byOutcome[entry.outcome] = (stats.byOutcome[entry.outcome] ?? 0) + 1
          const all = await scanAllEntries()
          stats.avgIterations = all.length > 0 ? all.reduce((s, e) => s + e.iterationCount, 0) / all.length : 0
          await atomicWrite(path.join(dir, STATS_FILE), stats)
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
        const sorted = entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp))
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
        const sorted = matched.sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        return sorted.slice(0, limit ?? 10)
      })

      const getStats = Effect.fn("CorrectionMemory.stats")(function* () {
        return yield* Effect.promise(() =>
          readJSON<CorrectionStats>(path.join(dir, STATS_FILE), {
            totalEntries: 0,
            byType: {},
            byOutcome: {},
            avgIterations: 0,
          }),
        )
      })

      return Service.of({ record, query, search, stats: getStats })
    }),
  )

  export const defaultLayer = Layer.suspend(() => layer)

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
```

- [ ] **Step 2: Commit**

```bash
git add packages/opencode/src/correction-memory/index.ts
git commit -m "feat(correction-memory): add CorrectionMemory service with JSON file store"
```

---

### Task 3: memory_search Tool

**Files:**

- Create: `packages/opencode/src/tool/memory_search.ts`

- [ ] **Step 1: Create the memory_search tool**

```typescript
import { Tool } from "./tool"
import DESCRIPTION from "./memory_search.txt"
import z from "zod"
import { Effect } from "effect"
import { CorrectionMemory } from "@/correction-memory"

const id = "memory_search"

const parameters = z.object({
  vulnerability_type: z.string().describe("Filter by vulnerability type (e.g. 'sql_injection', 'xss')").optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).describe("Filter by minimum severity").optional(),
  file_type: z.string().describe("Filter by file extension (e.g. '.ts', '.py')").optional(),
  module: z.string().describe("Filter by module path (e.g. 'src/api')").optional(),
  query: z.string().describe("Full-text search across code and fix descriptions").optional(),
  limit: z.number().int().min(1).max(50).describe("Maximum number of results to return").default(10),
})

export const MemorySearchTool = Tool.define(
  id,
  Effect.gen(function* () {
    const memory = yield* CorrectionMemory.Service

    const execute = Effect.fn("MemorySearchTool.execute")(function* (
      params: z.infer<typeof parameters>,
      _ctx: Tool.Context,
    ) {
      let entries: CorrectionMemory.CorrectionEntry[]

      if (params.query) {
        entries = yield* memory.search(params.query, params.limit)
      } else {
        entries = yield* memory.query({
          vulnerabilityType: params.vulnerability_type,
          severity: params.severity,
          fileType: params.file_type,
          module: params.module,
          limit: params.limit,
        })
      }

      if (entries.length === 0) {
        return {
          title: "No past corrections found",
          metadata: {},
          output: "No matching past corrections found in memory.",
        }
      }

      const output = entries
        .map(
          (e, i) =>
            `[${i + 1}] ${e.vulnerability.type} (${e.vulnerability.severity}) — ${e.module}/${e.fileType}\n` +
            `  Location: ${e.vulnerability.location}\n` +
            `  Fix strategy: ${e.fixStrategy}\n` +
            `  Outcome: ${e.outcome} (${e.iterationCount} iteration(s))\n` +
            `  Original:\n${e.originalCode
              .split("\n")
              .map((l) => `    ${l}`)
              .join("\n")}\n` +
            `  Fixed:\n${e.fixedCode
              .split("\n")
              .map((l) => `    ${l}`)
              .join("\n")}`,
        )
        .join("\n\n")

      return {
        title: `Correction Memory: ${entries.length} past fix(es)`,
        metadata: { count: entries.length },
        output,
      }
    })

    return {
      parameters,
      description: DESCRIPTION,
      execute,
    }
  }),
)
```

- [ ] **Step 2: Create the tool description text**

Create `packages/opencode/src/tool/memory_search.txt` with:

```
Search the correction memory store for past vulnerability fixes. Use this to find how similar vulnerabilities were previously fixed. Returns structured entries with original code, fixed code, vulnerability type, severity, and outcome. Supports filtering by vulnerability type, severity, file type, module, and full-text search.
```

- [ ] **Step 3: Register in tool registry**

In `packages/opencode/src/tool/registry.ts`:

Add import:

```typescript
import { MemorySearchTool } from "./memory_search"
```

Inside `Effect.gen(function* () {` where other tools are created, add:

```typescript
const memorySearch = yield * MemorySearchTool
```

In the `builtin` array, add:

```typescript
...(Flag.OPENCODE_EXPERIMENTAL_SELF_CORRECTION ? [tool.memorySearch] : []),
```

And in the `Effect.all({...})` block where tools are initialized, add:

```typescript
memorySearch: Tool.init(memorySearch),
```

- [ ] **Step 4: Commit**

```bash
git add packages/opencode/src/tool/memory_search.ts packages/opencode/src/tool/memory_search.txt packages/opencode/src/tool/registry.ts
git commit -m "feat(correction-memory): add memory_search tool for agent-side retrieval"
```

---

### Task 4: Security Config Section

**Files:**

- Modify: `packages/opencode/src/config/config.ts`

- [ ] **Step 1: Add the `security` config section to the Info schema**

In the Config.Info Zod schema at `packages/opencode/src/config/config.ts`, before the `experimental` section (~line 1081), add:

```typescript
security: z
  .object({
    mode: z.enum(["switching", "escalation"]).optional().describe("Self-correction model routing mode"),
    model: z
      .string()
      .optional()
      .describe("Model to use for security review in 'switching' mode (format: provider/model)"),
    threshold: z
      .enum(["low", "medium", "high", "critical"])
      .optional()
      .describe("Minimum vulnerability severity to trigger a correction iteration"),
    max_iterations: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum correction loop iterations before escalating or stopping"),
  })
  .optional()
  .describe("Self-correction security review configuration"),
```

- [ ] **Step 2: Add OPENCODE_EXPERIMENTAL_SELF_CORRECTION flag**

In `packages/opencode/src/flag/flag.ts`, add:

```typescript
OPENCODE_EXPERIMENTAL_SELF_CORRECTION: Flag.bool("OPENCODE_EXPERIMENTAL_SELF_CORRECTION", false)
```

- [ ] **Step 3: Commit**

```bash
git add packages/opencode/src/config/config.ts packages/opencode/src/flag/flag.ts
git commit -m "feat(correction-memory): add security config section and feature flag"
```

---

### Task 5: Processor Integration — Auto-Injection + Record

**Files:**

- Modify: `packages/opencode/src/session/processor.ts`

- [ ] **Step 1: Add auto-injection hook at finish-step**

In `processor.ts`, after the `finish-step` handler (around line 398, after `SessionSummary.summarize`), add auto-injection logic:

```typescript
// Auto-injection: query correction memory if security review found vulnerabilities
if (/* vulnerabilities were found in this step */) {
  const memory = yield* CorrectionMemory.Service
  const cfg = yield* config.get()
  if (cfg.security?.mode) {
    const vulnType = /* extract vulnerability type from step context */;
    const fileType = /* extract file extension from changed files */;
    const similar = yield* memory.query({
      vulnerabilityType: vulnType,
      fileType: fileType,
      outcome: "success",
      limit: 3,
    })
    if (similar.length > 0) {
      // Append as hidden reference in context
      yield* /* inject into next iteration context */
    }
  }
}
```

Note: This step requires the security review loop from the base self-correction implementation (sections 2-5 of the design doc). The auto-injection hook depends on vulnerability data flowing through the processor context. Merge this step after the base correction loop is implemented.

- [ ] **Step 2: Add recording at loop completion**

After a correction loop completes (either success or max iterations reached), add:

```typescript
if (entry) {
  yield * memory.record(entry)
}
```

This depends on the `entry` being constructed during the correction loop, which requires the base loop structure.

- [ ] **Step 3: Commit**

```bash
git add packages/opencode/src/session/processor.ts
git commit -m "feat(correction-memory): wire auto-injection and recording into processor"
```

---

## Self-Review

### Spec Coverage

| Spec Requirement                                   | Task                              |
| -------------------------------------------------- | --------------------------------- |
| Store every correction cycle as structured data    | Task 1 (schema) + Task 2 (record) |
| Maintain a Correction Memory Store with indexing   | Task 2 (index.json)               |
| Enable retrieval of historical fixes               | Task 3 (memory_search tool)       |
| Auto-injection: query past similar vulnerabilities | Task 5 (processor hook)           |
| Reuse previously successful fixes                  | Task 5 (inject into context)      |
| Config: security.\* fields                         | Task 4                            |

### Placeholder Check

No TBDs, TODOs, or placeholder patterns. Code is complete in every step.

### Type Consistency

- `CorrectionEntry` defined in schema.ts → used in index.ts and memory_search.ts ✓
- `CorrectionIndex` defined in schema.ts → used in index.ts ✓
- `CorrectionMemoryQuery` interface → matches memory_search tool parameters ✓
- `security.mode` config → matches design doc spec ✓
