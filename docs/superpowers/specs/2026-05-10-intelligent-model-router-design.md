# Intelligent Model Router for Orchestrator

**Date:** 2026-05-10
**Status:** Implemented

## Overview

The Intelligent Model Router adds automatic model selection to the OpenCode Orchestrator. Instead of the user manually picking a model, the orchestrator classifies each incoming request and routes sub-tasks to the optimal model from the user's favorites list — without any user action.

## Architecture

```
User Message
     |
     v
+-----------------------------------------------+
|  ORCHESTRATOR                                  |
|  1. Reads user message                         |
|  2. Calls Router Agent (Gemma 3 12B)           |
|     -> gets routing decision                   |
|  3. Decomposes multi-task requests             |
|  4. For each sub-task:                         |
|     -> calls task() with model override        |
|     -> dispatches to build/plan/etc.           |
+-----------------------------------------------+
     |                          |
     v                          v
+--------------+     +------------------+
| ROUTER       |     | BUILD / PLAN /   |
| (Gemma 3)    |     | SECURITY / etc.  |
| Classifies & |     | (optimal model   |
| recommends   |     |  per task)       |
| model +      |     |                  |
| category     |     |                  |
+--------------+     +------------------+
```

## Files Changed

| File                                                  | Change                                                  |
| ----------------------------------------------------- | ------------------------------------------------------- |
| `packages/opencode/src/agent/agent.ts`                | Add `router` agent definition + `PROMPT_ROUTER` import  |
| `packages/opencode/src/agent/prompt/router.txt`       | New file: router system prompt with routing table       |
| `packages/opencode/src/agent/prompt/orchestrator.txt` | Add Phase 0 routing instructions                        |
| `packages/opencode/src/tool/task.ts`                  | Add optional `model` parameter to schema and resolution |
| `packages/opencode/src/config/config.ts`              | Add `router` config schema                              |

## Routing Table

| Category            | Model                        | Purpose                         |
| ------------------- | ---------------------------- | ------------------------------- |
| `logic_architect`   | `deepseek/deepseek-reasoner` | Architecture, complex reasoning |
| `strategic_planner` | `minimax/m2.5`               | Orchestration, planning         |
| `workflow_manager`  | `hy3`                        | Long-running tasks              |
| `senior_developer`  | `llama-3.3-70b`              | Production code                 |
| `fast_builder`      | `deepseek/deepseek-chat`     | Prototyping                     |
| `security_auditor`  | `nvidia/nemotron`            | Vulnerability detection         |
| `context_engineer`  | `big-pickle`                 | Legacy code analysis            |
| `edge_assistant`    | `lfm2.5-1.2b-thinking`       | Simple lookups                  |

## Configuration

```json
{
  "router": {
    "enabled": true,
    "model": "google/gemma-3-12b-it"
  }
}
```
