# Self-Correction Loop Design

## Objective

Implement a multi-agent self-correction architecture within the OpenCode session processor, featuring hierarchical model routing, a Security Expert agent, and an autonomous feedback loop.

## Overview

The system extends the existing session processor with a post-generation security review step. After the Coder agent produces code changes, the session processor dispatches a Security Expert subagent to evaluate the changes. If vulnerabilities are found, feedback is routed back to the Coder for correction. This loop iterates until the code is clean or a threshold is reached.

## Components

### 1. Configuration (`/switching_mode`)

**Config key**: `security.mode` — values: `"switching"` | `"escalation"`

- Exposed to the user as `/switching_mode` for discoverability
- Persisted to project config under `security` namespace:

  ```json
  {
    "security": {
      "mode": "switching",
      "model": { "provider": "deepseek", "model": "deepseek-reasoner" },
      "threshold": "medium",
      "max_iterations": 3
    }
  }
  ```

- **`switching`**: Coder and Security Expert use different models. Coder uses the user's default model. Security Expert uses a security-specific model (configurable via config, falls back to DeepSeek Reasoner).
- **`escalation`**: Both use the same model. If the loop fails to converge after N iterations (default 3), the system escalates to DeepSeek Reasoner automatically.

**TUI command**: `/switching_mode` to view/set the mode. Persisted to project config.

Default: `"escalation"`.

### 2. Security Expert Agent

A new built-in subagent registered in `agent.ts`:

| Property    | Value                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| Name        | `security_expert`                                                                                              |
| Mode        | `subagent`                                                                                                     |
| Permissions | Read-only (read, grep, glob, lsp — no write, edit, bash)                                                       |
| Prompt      | Security-focused system prompt covering OWASP Top 10, injection, memory safety, logic flaws, exploitable paths |

**Model resolution**:

- If `switching_mode = "switching"`: uses the model specified in `config.security.model` (or `config.security.provider`), falling back to DeepSeek Reasoner.
- If `switching_mode = "escalation"`: uses the same model as the Coder. On escalation trigger, switches to DeepSeek Reasoner.

### 3. Security Review Tool

A new tool `security_review` that produces a structured vulnerability report:

```typescript
{
  vulnerabilities: Array<{
    severity: "low" | "medium" | "high" | "critical"
    type: string        // e.g. "sql_injection", "xss", "command_injection"
    location: string    // file:line
    description: string
    recommendation: string
  }>,
  summary: string,
  passed: boolean
}
```

**Hybrid analysis**:

1. **LLM analysis**: The tool calls the Security Expert's LLM with a diff of changed files and a security-focused prompt.
2. **Static analysis**: Shells out to available tools (semgrep, eslint, etc.) and parses results.
3. **Fusion**: Merges findings from both sources into a single structured report.

### 4. Controller Orchestrator (Embedded in Session Processor)

The self-correction loop is embedded in `processor.ts` at the `finish-step` event handler.

**Flow**:

```
Coder LLM call → finish-step → snapshot detects file changes
    → if changes AND self-correction enabled:
        → dispatch security_expert subagent
        → LLM call with security_review tool
        → collect report
        → if vulnerabilities found (severity >= threshold):
            → append findings as system/hidden message
            → increment iteration counter
            → if iterations < max (default 3):
                → re-enter Coder loop with findings in context
            → else:
                → surface warning, stop
        → else:
            → continue normally
```

**New processor state fields**:

```typescript
{
  correctionIterations: number,
  correctionEnabled: boolean,
  needsCorrection: boolean,
}
```

**Threshold**: Minimum vulnerability severity to trigger a correction iteration. Default: `"medium"`. Configurable via `config.security.threshold`.

### 5. Logging & Metrics

Events emitted to the bus for observability:

| Event                      | Data                                           |
| -------------------------- | ---------------------------------------------- |
| `correction-loop.start`    | iteration, model IDs                           |
| `correction-loop.review`   | vulnerability count, severity distribution     |
| `correction-loop.escalate` | reason, current model, target model            |
| `correction-loop.complete` | total iterations, final pass/fail, token usage |

## Files Modified

| File                                              | Change                                                  |
| ------------------------------------------------- | ------------------------------------------------------- |
| `packages/opencode/src/agent/agent.ts`            | Add `security_expert` agent definition                  |
| `packages/opencode/src/agent/prompt/security.txt` | New security expert system prompt                       |
| `packages/opencode/src/session/processor.ts`      | Embed self-correction loop in `finish-step` handler     |
| `packages/opencode/src/tool/security_review.ts`   | New security review tool (hybrid LLM + static analysis) |
| `packages/opencode/src/tool/security_review.txt`  | Security review LLM prompt                              |
| `packages/opencode/src/tool/registry.ts`          | Register security_review tool                           |
| `packages/opencode/src/config/config.ts`          | Add `switching_mode` and `security` config fields       |
| `packages/opencode/src/cli/cmd/tui/`              | Add `/switching_mode` command                           |
| `packages/opencode/src/session/llm.ts`            | Export `StreamInput` re-use for security calls          |
| `packages/opencode/src/provider/provider.ts`      | Add DeepSeek Reasoner model routing for escalation      |

## 6. Memory-Based Learning Layer (Tier 1a)

A persistent correction memory store that retains, indexes, and retrieves past correction experiences.

### Storage Layout

Location: `<Global.Path.data>/correction-memory/` (e.g., `~/.opencode/correction-memory/`)

```
correction-memory/
├── index.json              # compound key → entry IDs (fast lookup)
├── entries/                # individual correction records
│   ├── corr_<ulid>.json
│   └── corr_<ulid>.json
└── stats.json              # aggregate metrics (for Adaptive Loop tier)
```

### Entry Schema

Each `corr_<ulid>.json` file:

```typescript
{
  id: string,                // ULID
  timestamp: string,         // ISO 8601
  sessionID: string,
  vulnerability: {
    type: string,            // e.g. "sql_injection", "xss", "command_injection"
    severity: "low" | "medium" | "high" | "critical",
    location: string,        // file:line
  },
  originalCode: string,      // snippet of vulnerable code
  fixedCode: string,         // snippet of corrected code
  outcome: "success" | "partial" | "failure",
  iterationCount: number,
  fileType: string,          // extension-based, e.g. ".ts", ".py"
  module: string,            // inferred from path, e.g. "api/routes"
  fixStrategy: string,       // short label, e.g. "parameterize_query", "escape_output"
}
```

**Module inference**: Extracted from the file path relative to the worktree root. The first 2 directory components form the module name (e.g., `src/api/routes/user.ts` → `"src/api"`). Falls back to `"root"` for top-level files.
}

````

### Index Schema (`index.json`)

```typescript
{
  byType: Record<string, string[]>,        // vulnerability type → entry IDs
  bySeverity: Record<string, string[]>,    // severity → entry IDs
  byModule: Record<string, string[]>,      // module → entry IDs
  byFileType: Record<string, string[]>,    // file extension → entry IDs
  byOutcome: Record<string, string[]>,     // outcome → entry IDs
}
````

All compound lookups (e.g., "sql_injection + .ts + success") use intersection of the pre-built maps — O(1) per map look-up without scanning entries.

### Service Interface

```typescript
interface CorrectionMemory {
  // Called after each correction cycle completes
  record(entry: CorrectionEntry): Effect.Effect<void>

  // Called by auto-injection logic and memory_search tool
  query(input: {
    vulnerabilityType?: string
    severity?: string
    fileType?: string
    module?: string
    outcome?: string
    limit?: number
  }): Effect.Effect<CorrectionEntry[]>

  // Full-text search across originalCode and fixedCode
  search(text: string, limit?: number): Effect.Effect<CorrectionEntry[]>

  // Stats for Adaptive Loop layer
  stats(): Effect.Effect<{
    totalEntries: number
    byType: Record<string, number>
    byOutcome: Record<string, number>
    avgIterations: number
  }>
}
```

### Retrieval: Auto-Injection

Hooks into the `finish-step` handler in the processor: when the Security Expert finds vulnerabilities of type T in module M, the controller queries `CorrectionMemory.query({ vulnerabilityType: T, module: M, outcome: "success" })`. Top-K entries (default 3) are appended as a hidden reference message before the next Coder iteration.

### Retrieval: `memory_search` Tool

A new tool available to the Coder agent:

- **Parameters**: `vulnerability_type`, `severity`, `file_type`, `module`, `query` (text search), `limit`
- **Returns**: array of matching entries (original + fix code)
- **Permission**: read-only, available to the `build` and `security_expert` agents

### Write Path

After a correction cycle completes (success or max iterations), the processor calls `CorrectionMemory.record(entry)`:

1. Generates a ULID for the entry
2. Writes `entries/corr_<ulid>.json`
3. Updates `index.json` with the new entry ID in all relevant keys
4. Updates `stats.json`

All writes use atomic rename (`write tmp → rename`) to prevent corruption.

## 7. Files Modified (Memory Layer Addition)

| File                                                | Change                                                      |
| --------------------------------------------------- | ----------------------------------------------------------- |
| `packages/opencode/src/correction-memory/index.ts`  | New `CorrectionMemory` service (interface + implementation) |
| `packages/opencode/src/correction-memory/schema.ts` | Entry + Index Zod schemas                                   |
| `packages/opencode/src/tool/memory_search.ts`       | New `memory_search` tool                                    |
| `packages/opencode/src/tool/registry.ts`            | Register memory_search tool                                 |
| `packages/opencode/src/session/processor.ts`        | Hook auto-injection in finish-step; record after loop ends  |
| `packages/opencode/src/session/llm.ts`              | Expose for memory queries                                   |

## Edge Cases & Error Handling

- **No static analysis tools installed**: Security review degrades gracefully to LLM-only. The tool detects missing binaries and skips static analysis silently.
- **Empty diff / no file changes**: Skip security review entirely — no work to evaluate.
- **Escalation threshold reached**: The processor stops the loop and surfaces a warning in the message stream. The generated code is preserved but flagged.
- **User interrupts during security review**: The security subagent call respects the abort signal and cleans up via the existing `AbortController` pattern.
- **Concurrent session safety**: All correction state is per-processor-instance (per-message), stored in the existing `ProcessorContext`. No shared mutable state.
