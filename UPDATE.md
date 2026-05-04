# OpenCode Autonomous Capability System — UPDATE

## Overview

This update transforms OpenCode into a **Capability-Oriented Autonomous System** with 12 new subsystems across 5 phases. All additions are non-invasive — they overlay on top of existing systems without modifying or breaking them.

## Files Modified (Existing Code)

| File | Fix |
|------|-----|
| `packages/opencode/src/mcp/index.ts:189` | Removed extra `)` breaking `.pipe()` chain |
| `packages/opencode/src/mcp/index.ts:38,48` | `typeof MCPToolDef` → `MCPToolDef` (type used as value) |
| `packages/opencode/src/snapshot/index.ts:81,90` | Removed `Semaphore.available`/`Effect.onRelease` (Effect v4 API removed) |
| `packages/opencode/src/provider/sdk/copilot/responses/openai-responses-language-model.ts:345-382` | Removed corrupted duplicate code block |
| `packages/opencode/src/provider/sdk/copilot/responses/openai-responses-language-model.ts:312,314` | Added missing `topN`/`systemPrompt` variable definitions |
| `packages/opencode/src/tool/multiedit.ts:57` | Added `?.` fallback for `results.at(-1)` |
| `packages/opencode/src/storage/schema.ts` | Added `MemoryTable` to Drizzle schema re-exports |

## New Files (33 files, 2,056 lines)

### Phase 1 — Foundation

| File | Purpose |
|------|---------|
| `src/router/types.ts` | `RouteKind`, `ComplexityScore`, `RouteDecision`, `RoutingWeights` Zod schemas |
| `src/router/router.ts` | `Router.Service` — keyword-based task classifier + complexity scorer + capability selector |
| `src/capability/types.ts` | `Capability` interface, `CapabilityID` branded type, lifecycle states |
| `src/capability/registry.ts` | `CapabilityRegistry.Service` — register/lookup/query capabilities by route |
| `src/capability/loader.ts` | `CapabilityLoader.Service` — lazy-load + cache + error isolation |
| `src/capability/engine.ts` | `CapabilityEngine.Service` — `prepare(decision)` loads capabilities, `execute()` runs them |

### Phase 2 — Core Capabilities

| File | Purpose |
|------|---------|
| `src/security/types.ts` | `Finding`, `SecurityReport`, `Severity` schemas |
| `src/security/scanner.ts` | `SecurityScanner.Service` — regex-based secret detection (API keys, tokens, passwords) |
| `src/security/cve.ts` | `CveService.Service` — local CVE index matching (lodash, axios, express) |
| `src/security/ast-scan.ts` | `AstScanner.Service` — pattern-based vulnerability scanning (eval, innerHTML, exec) |
| `src/api-intel/types.ts` | `ApiEndpoint`, `OpenApiSpec`, `SdkConfig` schemas |
| `src/api-intel/json-to-types.ts` | `JsonToTypes.Service` — JSON → TypeScript type generation |
| `src/api-intel/openapi-infer.ts` | `OpenApiInfer.Service` — OpenAPI 3.0 schema inference from response samples |
| `src/api-intel/sdk-generator.ts` | `SdkGenerator.Service` — TypeScript SDK class codegen from OpenAPI spec |
| `src/simulation/types.ts` | `SimulationResult` schema, `VirtualFile`, `FileDiff` interfaces |
| `src/simulation/vfs.ts` | `VirtualFileSystem.Service` — in-memory virtual FS with diff tracking |
| `src/simulation/runner.ts` | `SimulationRunner.Service` — dry-run executor against VFS |
| `src/reactive/types.ts` | `PipelineConfig`, `PipelineStep`, `TaskExit` types |
| `src/reactive/pipeline.ts` | `ReactivePipeline.Service` — composable step pipeline (pipe/run/runParallel) |
| `src/reactive/scheduler.ts` | `Scheduler.Service` — parallel task execution with concurrency limits |

### Phase 3 — System Integration

| File | Purpose |
|------|---------|
| `src/session/capability-integration.ts` | `CapabilityIntegration.Service` — wraps `SessionProcessor` with Router + CapabilityEngine |
| `src/provider/smart-router.ts` | `ProviderRouter.Service` — complexity/latency/cost-aware model selection |

### Phase 4 — Learning System

| File | Purpose |
|------|---------|
| `src/memory/types.ts` | `MemoryEntry`, `MemoryStats`, `PruningConfig` schemas |
| `src/memory/db.ts` | `MemoryTable` Drizzle schema (SQLite, indexed by input_hash/route/time_created) |
| `src/memory/store.ts` | `MemoryStore.Service` — CRUD + auto-pruning (max 10K entries, every 100 inserts) |
| `src/skill/auto-generator.ts` | `AutoSkillGenerator.Service` — generates skills from memory patterns (anti-spam: min freq 5, success ≥70%, low variance, max 50 skills) |

### Phase 5 — Adaptive Intelligence

| File | Purpose |
|------|---------|
| `src/memory/vector.ts` | `VectorStore.Service` — TF-IDF embeddings + cosine similarity search |
| `src/learning/types.ts` | `RewardEvent`, `WeightState` schemas |
| `src/learning/reward.ts` | `RewardFn.Service` — `reward = 0.6*success + 0.2*latency_eff + 0.2*cost_eff - 0.5*failure` |
| `src/learning/optimizer.ts` | `Optimizer.Service` — gradient-free weight adjustment (EMA + learning rate 0.1) |
| `src/reflection/types.ts` | `CritiqueReport`, `Improvement` schemas |
| `src/reflection/critique.ts` | `Critique.Service` — post-execution analysis (success rate, latency, error patterns) |
| `src/reflection/improve.ts` | `Improve.Service` — generates prioritized improvement suggestions |

### Test Files (19 files, 53 tests)

| Directory | Tests |
|-----------|-------|
| `test/router/` | 11 tests — schemas + classify/score/select |
| `test/capability/` | 4 tests — registry CRUD |
| `test/security/` | 8 tests — types, CVE matching, AST scanning |
| `test/api-intel/` | 4 tests — JSON→types, OpenAPI inference |
| `test/simulation/` | 8 tests — VFS, runner |
| `test/reactive/` | 4 tests — pipeline chaining, scheduler |
| `test/memory/` | 7 tests — store CRUD/prune, vector similarity/search |
| `test/learning/` | 4 tests — reward function, optimizer |
| `test/reflection/` | 2 tests — critique, improvement types |
| `test/skill/` | 1 test — auto-generator candidates |

## Architecture

```
                    ┌──────────────────┐
                    │   OpenCode Core  │
                    └────────┬─────────┘
                             │
                    ┌────────▼─────────┐
                    │   Router Layer   │  ← classifies task type + complexity
                    │  (router/)       │
                    └────────┬─────────┘
                             │
                    ┌────────▼─────────┐
                    │ Capability Engine│  ← lazy-loads feature modules
                    │  (capability/)   │
                    └────────┬─────────┘
                             │
               ┌─────────────┼─────────────┐
               │             │             │
        ┌──────▼──────┐ ┌───▼────┐ ┌──────▼──────┐
        │  Security   │ │ API    │ │  Simulation │   ← on-demand capabilities
        │  (security/)│ │ Intel  │ │ (simulation/)│
        └─────────────┘ │(api-   │ └─────────────┘
                        │ intel/)│
        ┌─────────────┐ └────────┘ ┌─────────────┐
        │  Reactive   │            │  Memory     │   ← always available
        │ (reactive/) │            │  (memory/)  │
        └─────────────┘            └──────┬──────┘
                                          │
                                 ┌────────▼────────┐
                                 │  Learning +     │
                                 │  Reflection     │   ← async self-improvement
                                 │ (learning/      │
                                 │  reflection/)   │
                                 └─────────────────┘
```

## How to Build and Replace the Installed Binary

### Quick start (build & replace in one shot)

```bash
cd /home/abaza/StudioProjects/AI/opencode/packages/opencode
bun run build -- --single && \
cp dist/opencode-linux-x64/bin/opencode ~/.opencode/bin/opencode && \
chmod +x ~/.opencode/bin/opencode && \
echo "Done. Verify:" && ~/.opencode/bin/opencode --version
```

### Step by step

```bash
# 1. Run tests first
cd /home/abaza/StudioProjects/AI/opencode/packages/opencode
bun test --timeout 30000

# 2. Type-check (zero errors expected)
npx tsc --noEmit --project tsconfig.json

# 3. Build for current platform only
#    The --single flag skips cross-compilation, much faster
bun run build -- --single

# 4. Copy the compiled binary to the install location
#    Output is at dist/opencode-linux-x64/bin/opencode
cp dist/opencode-linux-x64/bin/opencode ~/.opencode/bin/opencode

# 5. Make sure it's executable
chmod +x ~/.opencode/bin/opencode

# 6. Verify
opencode --version
```

### Run directly from source (no install needed)

```bash
cd /home/abaza/StudioProjects/AI/opencode
bun run dev                      # starts the TUI
bun run dev serve                # starts headless API server
bun run dev --help               # show all commands
```
