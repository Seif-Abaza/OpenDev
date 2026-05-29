## Repo

- Bun 1.3+ monorepo managed by Bun workspaces + Turborepo
- Default branch is `dev`; local `main` may not exist, use `origin/dev` for diffs
- Package manager: `bun` (not npm/pnpm/yarn)
- `package.json` `type: "module"` — all code is ESM
- Read everything in docs/*.md

## Commands

```bash
bun install           # install all workspace deps from root
bun dev               # run opencode from source (alias for packages/opencode)
bun dev <dir>         # run opencode targeting <dir>
bun dev serve         # start headless API server on :4096
bun typecheck         # runs turbo typecheck across all packages
```

- **Tests must run from package dirs**, not root (`bun test` exits 1 at root — guard via `bunfig.toml`)
- `bun turbo test:ci` from root runs unit tests across packages with JUnit output

## Packages

| Path                        | Description                                      |
| --------------------------- | ------------------------------------------------ |
| `packages/opencode`         | Core CLI + server. Entry: `src/index.ts`         |
| `packages/app`              | Web UI (SolidJS, Vite). Entry: `src/index.ts`    |
| `packages/ui`               | Shared SolidJS UI components (`@opencode-ai/ui`) |
| `packages/sdk/js`           | TypeScript SDK (`@opencode-ai/sdk`)              |
| `packages/desktop`          | Tauri desktop app (wraps `packages/app`)         |
| `packages/desktop-electron` | Electron desktop app                             |
| `packages/console/*`        | Console/control-panel app (multi-package)        |
| `packages/plugin`           | `@opencode-ai/plugin` source                     |
| `packages/script`           | Shared script helpers                            |
| `infra/`                    | SST/Cloudflare infrastructure (`sst.config.ts`)  |

## Architecture

### `packages/opencode` — Core CLI + API server

Entrypoint: `src/index.ts` — uses `yargs` to register all CLI commands. Middleware on startup runs SQLite schema migrations (`JsonMigration`).

**CLI layer** (`src/cli/cmd/`):

- `run.ts` — default command, boots the interactive TUI
- `serve.ts` — headless API server (`opencode serve`)
- `web.ts` — server + opens browser (`opencode web`)
- `tui/` — the **terminal UI**, a SolidJS app rendered via `@opentui/solid` (a TUI framework for SolidJS). Routes in `routes/{home,session}/`, context providers in `context/`, reusable dialogs in `component/`

**API server** (`src/server/`):

- Built with **Hono** (`hono-openapi` for typed routes, OpenAPI spec generation)
- `server.ts` — creates Hono app, registers middleware (CORS, basic auth, compression, error handler), WS via `@hono/node-ws`
- `router.ts` — routes requests to workspace-scoped `Instance` handlers
- `routes/` — 14 route files (session, project, config, provider, pty, file, event, etc.)
- `instance.ts` — per-workspace server instances (one per open directory)

**Session & Agent** — the core AI loop:

- `session/processor.ts` — Effect-powered LLM request loop: streams LLM responses, executes tool calls, handles overflow/compaction/retry
- `session/llm.ts` — LLM interaction layer (calls `ai` SDK)
- `session/message-v2.ts` — message model (assistant, tool, file parts)
- `agent/agent.ts` — agent definitions (name, model, permission, subagent/primary/all modes). Built-in agents: `build`, `plan`, `general`
- `agent/prompt/` — system prompts (compaction, explore, summary, title)

**Tool system** (`src/tool/`):

- Each tool defines a Zod schema + Effect-based execute function
- 20+ tools: `read`, `write`, `edit`, `bash`, `glob`, `grep`, `codesearch`, `apply_patch`, `webfetch`, `websearch`, `question`, `task`, `ls`, `lsp`, `todo`, `plan`, `skill`, `truncate`, `memory_search`, etc.
- `registry.ts` — tool registration and dispatch
- `schema.ts` — tool parameter schemas

**Provider system** (`src/provider/`):

- Multi-provider LLM support (OpenAI, Anthropic, Google, AWS Bedrock, Azure, Groq, Mistral, Together, xAI, Perplexity, DeepInfra, Cerebras, Cohere, OpenRouter, local models, etc.)
- `provider.ts` — unified provider interface
- `transform.ts` — request/response transforms for provider-specific formats
- `auth.ts` — provider authentication
- `models.ts` — model listing and selection

**Support subsystems**:

- `lsp/` — LSP client management: launches language servers, manages diagnostics, completions, and code actions (heaviest file: `server.ts` at ~1900 lines)
- `mcp/` — MCP (Model Context Protocol) client integration (auth, OAuth callback, provider)
- `pty/` — PTY (pseudo-terminal) with bun/node conditional backends (`pty.bun.ts` / `pty.node.ts`)
- `shell/` — shell command execution
- `git/` — git integration
- `file/` — file watching (`watcher.ts`), ripgrep search, file ignore rules
- `storage/` — SQLite via Drizzle ORM, JSON migration system, schema definitions
- `config/` — project config loading, TUI config, markdown config (includes `security.*` fields for self-correction settings)
- `auth/` — API key authentication
- `permission/` — permission evaluation and ruleset system
- `question/` — interactive user prompts
- `snapshot/` — filesystem snapshot for change detection
- `project/` — project management (bootstrap, instance, VCS, state)
- `bus/` — event bus (pub/sub for cross-component events, global sync)
- `control-plane/` — multi-workspace / org-level workspace management (SSE, adaptors)
- `share/` — session sharing
- `sync/` — cross-device event sync
- `worktree/` — git worktree management
- `skill/` — agent skill discovery and loading
- `plugin/` — external plugin system (cloudflare worker, GitHub Copilot, codex, etc.)
- `account/` — user account management (console repo integration, URL management)
- `acp/` — Agent Client Protocol support (ACP agent, ACP session)
- `effect/` — Effect.ts wiring (runtime, instance state, logging, OLTP, spawner)
- `flag/` — feature flags / env-var configuration (flags include `OPENCODE_EXPERIMENTAL_SELF_CORRECTION` for correction memory tools)
- `format/` — code formatter integration
- `global/` — global paths and data directory management
- `env/` — environment variable normalization
- `installation/` — install path, version metadata, isLocal detection
- `ide/` — IDE detection
- `correction-memory/` — persistent correction memory store (JSON file-based, indexed by vulnerability type/severity/module, supports query and full-text search via `memory_search` tool)
- `util/` — 34 utility modules (log, error, fs, process, rpc, keybind, hash, signal, etc.)

### `packages/app` — Web UI

SolidJS + Vite SPA. Entrypoint: `src/index.ts` (exports app shell + context providers). Key directories:

- `pages/` — top-level routes: `home`, `session`, `directory-layout`, `error`
- `components/` — 35+ reusable components (dialogs, file tree, prompt input, terminal, settings, titlebar, session panel, model selector, status popover, etc.)
- `context/` — Reactivity: command palette, language/i18n, server connection, platform detection
- `hooks/` — shared SolidJS hooks
- `e2e/` — Playwright E2E tests with custom fixtures, selectors, and action helpers

### `packages/ui` — Shared UI Components (`@opencode-ai/ui`)

SolidJS component library used by both the web app and the TUI. Exports via `package.json` `exports` map: components, i18n, Pierre diff viewer, hooks, context, styles (Tailwind), theme, icons.

### `packages/sdk/js` — TypeScript SDK (`@opencode-ai/sdk`)

Client library for the OpenCode API. Generated from OpenAPI spec. Exports: `client`, `server`, `v2`, `v2/client`, `v2/server`, `v2/gen/client`.

### `packages/desktop` — Tauri Desktop App

Rust (Tauri v2) shell wrapping the SolidJS web app. Key files:

- `src/bindings.ts` — auto-generated Tauri Specta bindings (core commands/events). **Never call `invoke` directly**.
- `src/entry.tsx` — app entry
- `src/menu.ts` — native menu
- `src/updater.ts` — auto-update

### `packages/desktop-electron` — Electron Desktop App

Electron version of the desktop app. Three-process architecture:

- `src/main/` — main process (IPC handlers registered in `ipc.ts`)
- `src/preload/` — preload scripts (exposes `window.api`)
- `src/renderer/` — SolidJS renderer

### `packages/console/*` — Console / Control Panel

Multi-package admin console:

- `console/app` — SolidJS + Vite admin SPA
- `console/core` — backend logic with Drizzle ORM migrations
- `console/function` — Cloudflare Workers (serverless API handlers)
- `console/mail` — email templates
- `console/resource` — shared resources

### `packages/plugin` — Agent Plugin Framework (`@opencode-ai/plugin`)

SDK for building plugins that extend OpenCode agents. Exports: `tool`, `shell`, `tui`, `example`.

### Infrastructure (`infra/` + `sst.config.ts`)

Deployed via **SST v3** on **Cloudflare**:

- `infra/app.ts` — main API worker (`packages/function/src/api.ts`), web domain, secrets, R2 bucket
- `infra/console.ts` — console/control-plane deployment
- `infra/enterprise.ts` — enterprise edition deployment (PlanetScale DB, self-hosted)
- `infra/secret.ts` — secret management
- `infra/stage.ts` — environment stages (dev/prod)

## Key toolchain facts

- **TypeScript**: `tsgo` for typechecking (never `tsc` directly).
  - `packages/opencode`: `tsgo --noEmit`
  - `packages/app`: `tsgo -b`
- **SolidJS** for UI (both TUI via `@opentui/solid` and web via `solid-js`).
  - TUI JSX import source: `@opentui/solid`
  - Web: uses `createStore` over multiple `createSignal`
- **Effect.ts** framework in core (`packages/opencode`); see `packages/opencode/AGENTS.md` for patterns.
- **Drizzle ORM** for SQLite; schema in `src/**/*.sql.ts`; migrations via `bun run db generate --name <slug>` (from `packages/opencode`).
- **Conditional imports** via `package.json` `imports` field: `#db` and `#pty` switch between bun/node backends.
- Use `bun run --conditions=browser` for browser-compatible mode.
- Types use `zod` for validation schemas.
- Formatter: `prettier` (semi: false, printWidth: 120).

## Codegen

- `./script/generate.ts` (from root) regenerates JS SDK + OpenAPI spec. Called from `packages/opencode/script/build.ts` at build time.
- Run standalone: `bun ./packages/sdk/js/script/build.ts`

## Testing

- **Unit**: `bun test` (from package dirs, never root). In packages/opencode: `bun test --timeout 30000`.
- **E2E**: Playwright in `packages/app`. Key commands: `test:e2e`, `test:e2e:local` (full server), `test:e2e:ui` (playwright UI).
- **Typecheck**: `bun typecheck` from root (turbo), or per-package `tsgo`.
- Use `await using tmp = await tmpdir({ git?, config?, init?, dispose? })` from `test/fixture/fixture.ts` for temp dirs.
- Migration tests: folders in `migration/` have per-folder layout with `migration.sql` + `snapshot.json` (no `_journal.json`).

## Style

Follow the existing style in `packages/opencode/AGENTS.md` and `CONTRIBUTING.md` — single-word names, no `else`, no unnecessary destructuring, prefer `const`, prefer `Effect.gen` in Effect code, avoid `any`.

## Infrastructure

- SST v3 on Cloudflare (`sst.config.ts` in root)
- `infra/app.ts`, `infra/console.ts`, `infra/enterprise.ts` — deployment stacks
- `sst shell` for infrastructure shell access

## CI

- `publish.yml` handles version bumps and releases
- `generate.yml` auto-commits generated code on dev pushes
- `opendev.yml` runs `/oc` or `/opendev` commands in PR/issue comments
- `test.yml` runs unit + e2e on dev and PRs
- Windows CI disables filewatcher via `OPENCODE_EXPERIMENTAL_DISABLE_FILEWATCHER`

## Orchestrator Pipeline Agents

The orchestrator pipeline manages a deterministic 5‑phase workflow. Each phase dispatches a specialized subagent through the `task` tool. State is persisted to `.opendev/kv.json` via the `orchestrator_state` tool.

### Agent Roles

| Agent                 | Phase | Purpose                                                                                                    | Tools                                                                 |
| --------------------- | ----- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Orchestrator-Main** | 0‑5   | Pipeline manager — dispatches phases in order, evaluates feasibility, triggers mode_swap                   | `task`, `orchestrator_state`, `mode_swap`, `tool_check`, `question`   |
| **Router**            | 0     | Intelligent model routing — classifies task intent, maps to optimal module/role from routing table         | `read`, `grep`, `glob`                                                |
| **Analyzer**          | 1     | Situational analysis — deep-scans user request + project state, produces structured "State of Play" report | `read`, `grep`, `glob`, `bash`, `webfetch`, `websearch`, `codesearch` |
| **Skill_Librarian**   | 2     | Skill discovery — queries available skills, selects relevant ones for the implementation phase             | `read`, `grep`, `glob`, `skill`                                       |
| **System_Env**        | 3     | Tool readiness — cross-references required toolset against host machine installations                      | `read`, `grep`, `glob`, `bash`                                        |
| **Architect**         | 4     | Strategic planning — updates AGENTS.md, writes Next-Stage-Prompt / implementation plan                     | `read`, `grep`, `glob`, `bash`, `write`, `edit`                       |
| **Build Agent**       | 5     | Execution — implements the plan after mode_swap transitions from PLAN to BUILD mode                        | Full toolset per configured permissions                               |

### Module-to-Role Mapping

Each phase is backed by specific AI modules with assigned roles. See `packages/opencode/system_flow.json` for the complete lifecycle mapping.

| Category                  | Assigned Role             | Module Name                   | Primary Responsibility                                 |
| ------------------------- | ------------------------- | ----------------------------- | ------------------------------------------------------ |
| logic_architect           | Logic & Math Architect    | DeepSeek Reasoner             | Complex reasoning, algorithms, system architecture     |
| strategic_orchestrator    | Strategic Orchestrator    | MiniMax M2.5 (free)           | Task planning, multi-agent coordination                |
| alternative_planner       | Alternative Planner       | MiniMax M2.5 Free             | Secondary planning, fallback orchestration             |
| senior_code_builder       | Senior Code Builder       | Llama 3.3 70B Instruct (free) | Production code, unit tests, feature implementation    |
| micro_logic_verifier      | Micro-Logic Verifier      | LFM2.5-1.2B-Thinking (free)   | Fast logic checks, command explanations                |
| prompt_engineer           | Prompt Engineer           | Gemma 3 27B (free)            | Prompt optimization, instruction clarity               |
| context_integrator        | Context Integrator        | Gemma 4 31B (free)            | Large context merging, project-wide awareness          |
| creative_feature_designer | Creative Feature Designer | GLM 4.5 Air (free)            | UI/UX logic design, creative feature innovation        |
| documentation_expert      | Documentation Expert      | Elephant (free)               | READMEs, technical docs, AGENTS.md                     |
| legacy_code_analyst       | Legacy Code Analyst       | Big Pickle                    | Skill extraction, repo summarization, code archaeology |
| fast_prototyping          | Fast Prototyping          | DeepSeek Chat                 | General queries, rapid boilerplate, scaffolding        |
| security_auditor          | Security & Bug Auditor    | Nemotron 3 Super Free         | CVE scanning, security auditing, threat analysis       |

### Workflow Logic

The modules interact according to these rules:

1. **Pre-Dispatch Consult**: The Strategic Orchestrator (MiniMax M2.5) must consult the Logic & Math Architect (DeepSeek Reasoner) before dispatching complex tasks to the Senior Code Builder.
2. **Security Veto**: If a task requires both security and coding, the Security & Bug Auditor (Nemotron 3 Super Free) has the final veto over the Senior Code Builder (Llama 3.3 70B Instruct).
3. **Skill Infusion**: The Legacy Code Analyst (Big Pickle) must provide vectorized skills to the Strategic Orchestrator during the planning phase.
4. **Fallback Chain**: If the primary module is unavailable: MiniMax M2.5 (free) → MiniMax M2.5 Free → DeepSeek Reasoner → DeepSeek Chat.

### State Model

Defined in `src/orchestrator/types.ts`:

- `Phase`: `"1"` | `"2"` | `"3"` | `"4"` | `"5"` | `"complete"`
- `PhaseStatus`: `"pending"` | `"active"` | `"completed"` | `"failed"`
- `OrchestratorMode`: `"plan"` | `"build"`
- `OrchestratorState`: `{ phase, statuses, mode, active, stateReport?, planPath? }`

State is loaded/stored via `src/orchestrator/index.ts` using the `.opendev/kv.json` file. The `orchestrator_state` tool provides `report`, `update_phase`, `update_report`, `set_active`, `reset`, `set_plan_path`, and `set_mode` actions.

### Pipeline Flow

1. **Phase 0 (Router)**: Classifies the user request → records routing decision.
2. **Phase 1 (Analyzer)**: Produces "State of Play" report → recorded in kv.
3. **Phase 2 (Skill_Librarian)**: Discovers relevant skills → selects subset for next phase.
4. **Phase 3 (System_Env)**: Verifies tool availability → reports findings.
5. **Phase 4 (Architect)**: Updates AGENTS.md + writes implementation plan → plan path recorded.
6. **Phase 5 (Orchestrator-Main)**: Reviews plan with user → `mode_swap` transitions to BUILD mode.

### Related Files

| File                                      | Purpose                                                      |
| ----------------------------------------- | ------------------------------------------------------------ |
| `src/orchestrator/types.ts`               | Phase/state type definitions                                 |
| `src/orchestrator/index.ts`               | State persistence (load/persist/transition)                  |
| `src/tool/orch_state.ts`                  | `orchestrator_state` tool for pipeline tracking              |
| `src/tool/mode_swap.ts`                   | `mode_swap` tool for PLAN→BUILD transition                   |
| `src/tool/tool_check.ts`                  | `tool_check` tool for host verification                      |
| `src/tool/mode-swap.txt`                  | mode_swap tool description                                   |
| `src/agent/prompt/orchestrator.txt`       | Orchestrator-Main system prompt                              |
| `src/agent/prompt/router.txt`             | Phase 0 router system prompt                                 |
| `src/agent/prompt/analyzer.txt`           | Phase 1 analyzer system prompt                               |
| `src/agent/prompt/skill_librarian.txt`    | Phase 2 skill librarian system prompt                        |
| `src/agent/prompt/system-environment.txt` | Phase 3 system_env system prompt                             |
| `src/agent/prompt/architect-planner.txt`  | Phase 4 architect system prompt                              |
| `src/agent/agent.ts`                      | Agent registry (all agents registered here with permissions) |
| `src/tool/registry.ts`                    | Tool registry (orchestrator tools wired in)                  |

### More Resource Must Read it 

- docs/ai-sdk-updates.md
- docs/BUILD_INSTALL.md
- docs/CONTRIBUTING.md
- docs/dep.md
- docs/DIGRAM.md
- docs/PDF_TOOLS.md
- docs/PLAN.md
- docs/README.ar.md
- docs/README.md
- docs/REPORT.md
- docs/SECURITY.md
- docs/session-ses_20c8.md
- docs/STATS.md
- docs/UPCOMING_CHANGELOG.md
- docs/UPDATE.md
- docs/superpowers/plans/2026-05-04-correction-memory-layer.md
- docs/superpowers/specs/2026-05-04-self-correction-loop-design.md
- docs/superpowers/specs/2026-05-10-intelligent-model-router-design.md
