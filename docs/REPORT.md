# Full Issue Report & Performance Analysis

Generated: 2026-05-12

---

## A. Fixed Bugs

### CRITICAL 1: `CorrectionMemory.defaultLayer` doesn't exist (crash on every prompt)

| Field | Detail |
|-------|--------|
| **File** | `src/tool/registry.ts:366` |
| **Root cause** | `CorrectionMemory` namespace only exports `layer`, but `defaultLayer` was referenced. `Layer.provide(undefined)` caused Effect runtime's internal `.build()` call on `undefined` |
| **Error** | `TypeError: undefined is not an object (evaluating 'that.build')` |
| **Trigger** | First session/tool operation after startup (submitting a prompt) |
| **Fix** | `CorrectionMemory.defaultLayer` → `CorrectionMemory.layer` |

### CRITICAL 2: Orchestrator `"*": "deny"` overrode `task: "allow"`

| Field | Detail |
|-------|--------|
| **File** | `src/agent/agent.ts` |
| **Root cause** | Permission evaluator uses `findLast()`. Wildcard `*: "deny"` was listed AFTER `task: "allow"`, silently negating it. Orchestrator couldn't dispatch any subagents via the `task` tool. |
| **Fix** | Removed `"*": "deny"`, added explicit `write: "deny"`, `edit: "deny"`, `apply_patch: "deny"` instead |

### CRITICAL 3: Missing Layer services — Layer composition failure

| Field | Detail |
|-------|--------|
| **File** | `src/effect/app-runtime.ts:110` |
| **Root cause** | `AgentLoop.defaultLayer` requires `PoWEngine.Service` and `CVELearning.Service`, but they were not provided in `AppLayer`. `Layer.mergeAll()` doesn't resolve dependencies — they must be provided via `Layer.provide()`. |
| **Type error** | `Type 'PoWEngine.Service \| CVELearning.Service' is not assignable to type 'never'` |
| **Fix** | Added `PoWEngine.defaultLayer` and `CVELearning.defaultLayer` via `Layer.provide()` chain |

### MEDIUM 4: TUI stored `orch.status` as JSON string, not object

| Field | Detail |
|-------|--------|
| **File** | `src/cli/cmd/tui/app.tsx` |
| **Fix** | Removed `JSON.stringify(...)` — store as plain object |

### LOW 5: Test type errors `string` not assignable to Phase union

| Field | Detail |
|-------|--------|
| **File** | `test/orchestrator/stress.test.ts` |
| **Fix** | Added `as const` and `as Phase` type assertions |

---

## B. Pre-existing Type Errors (still present, not from this session)

| File | Error | Impact |
|------|-------|--------|
| `test/session/compaction-cache.test.ts` (9 errors) | AI SDK v3 stream type mismatch — missing `id` field on `TextStreamPart` types | Tests may fail |
| `test/session/prompt-effect.test.ts:203` | Layer `Service` not assignable to `never` | Test may fail |
| `test/session/snapshot-tool-race.test.ts:167` | Same Layer type issue | Test may fail |
| `test/simulation/runner.test.ts:24` | Effect return type mismatch (`Error` vs `never`) | Test may fail |

---

## C. Performance Fixes

### C1. `ToolRegistry.tools()` caching

**Before**: Every session turn rebuilt ALL tool descriptions via `Effect.forEach` with `plugin.trigger("tool.definition", ...)` per tool. For `TaskTool` and `SkillTool`, also called `describeTask()` (iterator all agents + permission evaluation) and `describeSkill()` (query skills).

**After**: Added `Map<string, Tool.Def[]>` cache keyed by agent name. First call builds, subsequent calls return cached.

**Estimated impact**: -50 to -200ms per LLM call

**File**: `src/tool/registry.ts`

### C2. Removed 404-ing plugins from config

**Before**: 3 plugins (`openspec`, `opencode-plugin-openspec`, `fullstack-dev-skills@jeffallan`) 404'd on npm every startup, each waiting for npm timeout before erroring out.

**After**: Removed from both `~/.config/opencode/opencode.json` and `~/.config/opendev/opencode.json`.

**Estimated impact**: -1000 to -3000ms on startup

### C3. Fixed AppRuntime Layer dependency resolution

**Before**: `AppLayer` with 46+ services merged via `Layer.mergeAll()` but `AgentLoop`'s `PoWEngine` and `CVELearning` dependencies unfulfilled → Layer composition crashed on first session creation.

**After**: `PoWEngine.defaultLayer` and `CVELearning.defaultLayer` properly provided.

**Files**: `src/effect/app-runtime.ts`, `src/opendev/security/pow-engine.ts`, `src/opendev/security/cve-learning.ts`

---

## D. Performance Bottlenecks Analysis

### Measured timings (from `opencode serve`)

| Phase | Duration | Notes |
|-------|----------|-------|
| DB migration | ~15ms | 10 SQLite migrations |
| Plugin loading | ~20ms | 6 internal + 1 external (superpowers) |
| LSP server listing | ~1ms | 30+ servers enumerated (not all started) |
| File watcher init | ~4ms | inotify backend |
| Bus subscriptions | ~11ms | session.updated, message.updated, etc. |
| Format init | ~1ms | |
| **First session create** | **~1155ms** | total from HTTP request |
| **Subsequent API call** | **~113ms** | cold instance initialization |

### Bottleneck breakdown

| Bottleneck | Cost | Detail |
|------------|------|--------|
| 147MB binary load | ~1000ms | Bun bundles all deps; binary load + JIT |
| Plugin npm installs | variable | External plugins install at startup |
| Layer composition | ~50ms | Effect traverses 46+ service dependency graph |
| Tool resolution (uncached) | ~50-200ms | Rebuilt every turn; **now cached** |
| LSP (30+ servers) | ~50ms init | Process spawning; memory overhead |
| KV file I/O | ~1-10ms | Already cached by `makeKV()` |

### Deferred optimizations

| Issue | Reason | Alternative |
|-------|--------|-------------|
| **Lazy LSP** (30 servers) | Deep change in `src/lsp/server.ts` (~1900 lines), high risk | Use `lsp: { disabled: true }` in config |
| **Async KV I/O** | Already cached by `makeKV()` — negligible | Already acceptable |
| **147MB binary** | `bun build` bundles everything | `--minify` reduces marginally |
| **Skill/instruction caching** | Deep change in `src/session/prompt.ts` prompt builder | Low impact per turn |
| **AI SDK test errors** | Upstream API breaking change in `ai` package v3 | Pin `ai` SDK version |

---

## E. Tests

### Orchestrator tests

```
bun test test/orchestrator/ --timeout 30000

 34 pass
 0 fail
 214 expect() calls
Ran 34 tests across 4 files. [~900ms]
```

| Test file | Tests | Coverage |
|-----------|-------|----------|
| `schema.test.ts` | 5 | Phase/Status/Mode zod validation, labels |
| `index.test.ts` | 8 | State load, persist, transition, activate, reset |
| `tool_check.test.ts` | 7 | KV keys, Phase/Status parsing, labels |
| `stress.test.ts` | 14 | Full pipeline, recovery, concurrency, 100x rapid transitions, edge cases |

---

## F. Complete File Change Log

### Source files modified

| File | Change |
|------|--------|
| `src/tool/registry.ts` | `CorrectionMemory.defaultLayer` → `.layer` |
| `src/tool/registry.ts` | Added `Map<string, Tool.Def[]>` cache in `tools()` method |
| `src/agent/agent.ts` | Removed `"*": "deny"` from orchestrator, explicit denies for write/edit/apply_patch |
| `src/effect/app-runtime.ts` | Added `PoWEngine.defaultLayer` + `CVELearning.defaultLayer` via `Layer.provide()` |
| `src/cli/cmd/tui/app.tsx` | Removed `JSON.stringify()` on `orch.status` |

### Source files created

| File | Purpose |
|------|---------|
| `src/orchestrator/types.ts` | Phase enums, state schema |
| `src/orchestrator/index.ts` | State machine (load/persist/transition/reset) |
| `src/agent/prompt/orchestrator.txt` | Meta-orchestrator system prompt |
| `src/agent/prompt/analyzer.txt` | Phase 1 agent prompt |
| `src/agent/prompt/skill-librarian.txt` | Phase 2 agent prompt |
| `src/agent/prompt/system-environment.txt` | Phase 3 agent prompt |
| `src/agent/prompt/architect-planner.txt` | Phase 4 agent prompt |
| `src/tool/orch_state.ts` | `orchestrator_state` tool |
| `src/tool/mode_swap.ts` | `mode_swap` tool |
| `src/tool/tool_check.ts` | `tool_check` tool |
| `src/tool/mode-swap.txt` | mode_swap tool description |

### Config files cleaned

| File | Change |
|------|--------|
| `~/.config/opencode/opencode.json` | Removed 3 404-ing plugins |
| `~/.config/opendev/opencode.json` | Removed 3 404-ing plugins |

### Test files created

| File | Tests |
|------|-------|
| `test/orchestrator/schema.test.ts` | 5 |
| `test/orchestrator/index.test.ts` | 8 |
| `test/orchestrator/tool_check.test.ts` | 7 |
| `test/orchestrator/stress.test.ts` | 14 |

---

## G. Build Verification

| Check | Result |
|-------|--------|
| `tsgo --noEmit` | 0 errors in changed files (pre-existing test errors remain) |
| `bun test test/orchestrator/` | 34/34 pass, 214 expect calls |
| `bun run build -- --single` | Smoke test passed (`0.0.0-main-202605121048`) |
| `opencode serve` | Server starts without Layer crash |
| `POST /api/sessions` | Session created successfully, 200 response |
