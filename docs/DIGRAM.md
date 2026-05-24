# OpenCode — Full System Architecture Diagram

> **Last updated:** 2026-05-12
> This document provides a complete visual breakdown of the OpenCode project across all major modes: **Build**, **Orchestrator**, and **Plan**. Generated from the actual source code and system configuration.

---

## 1. High-Level System Architecture

```mermaid
graph TB
    subgraph "User Interfaces"
        CLI["CLI (Yargs)
        packages/opencode/src/cli/"]
        TUI["Terminal UI (SolidJS + @opentui/solid)
        packages/opencode/src/cli/cmd/tui/"]
        WEB["Web UI (SolidJS + Vite)
        packages/app/"]
        DESKTOP_T["Tauri Desktop (Rust v2)
        packages/desktop/"]
        DESKTOP_E["Electron Desktop
        packages/desktop-electron/"]
    end

    subgraph "Core Engine"
        SESSION["Session Processor
        src/session/processor.ts
        Effect-powered LLM loop"]
        LLM["LLM Interaction Layer
        src/session/llm.ts"]
        TOOL_REG["Tool Registry
        src/tool/registry.ts
        20+ tools"]
        AGENT_MGR["Agent Manager
        src/agent/agent.ts
        Agent definitions & permissions"]
    end

    subgraph "Provider Layer"
        PROVIDER["Provider System
        src/provider/
        Multi-provider LLM support"]
        MODELS["Model Selection
        src/provider/models.ts"]
        AUTH_PROV["Auth Provider
        src/provider/auth.ts"]
        TRANSFORM["Request/Response Transform
        src/provider/transform.ts"]
    end

    subgraph "Infrastructure & Storage"
        SQLITE["SQLite (Drizzle ORM)
        src/storage/"]
        KV["KV Store (JSON)
        .opencode/kv.json"]
        FILESYSTEM["File System
        src/file/
        watcher, search, ignore rules"]
        LSP["LSP Client Manager
        src/lsp/"]
    end

    subgraph "Build Artifacts"
        SDK["TypeScript SDK
        packages/sdk/js/"]
        OPENAPI["OpenAPI Spec
        auto-generated"]
        SSG["SST v3 Infrastructure
        infra/ + sst.config.ts"]
    end

    CLI --> SESSION
    TUI --> SESSION
    WEB -->|HTTP/WS| SESSION
    DESKTOP_T -->|Tauri IPC| SESSION
    DESKTOP_E -->|Electron IPC| SESSION
    SESSION --> LLM
    SESSION --> TOOL_REG
    SESSION --> AGENT_MGR
    LLM --> PROVIDER
    PROVIDER --> MODELS
    PROVIDER --> AUTH_PROV
    PROVIDER --> TRANSFORM
    SESSION --> SQLITE
    SESSION --> LSP
    TOOL_REG --> FILESYSTEM
    WEB -->|REST API| OPENAPI
    SDK -->|client| OPENAPI
```

---

## 2. Package / Monorepo Architecture

```mermaid
graph TB
    subgraph "Monorepo Root (Bun + Turborepo)"
        ROOT["/ - Bun workspaces + turbo.json
        package.json type:module"]
        AGENTS_MD["AGENTS.md
        Repo guide & conventions"]
        DIGRAM["DIGRAM.md
        This diagram"]
        INFRA["infra/
        SST v3 Cloudflare stacks"]
        SCRIPTS["script/
        Codegen scripts"]
    end

    subgraph "packages/opencode"
        CORE["Core CLI + API Server
        Entry: src/index.ts"]
        CLI_LYR["CLI Layer
        src/cli/cmd/
        run.ts, serve.ts, web.ts"]
        TUI_LYR["TUI Application
        src/cli/cmd/tui/
        SolidJS routes, contexts"]
        API_SRV["API Server
        src/server/
        Hono + hono-openapi"]
        SESSION_MOD["Session & Agent
        src/session/ + src/agent/"]
        TOOL_SYS["Tool System
        src/tool/"]
        MCP_INT["MCP Integration
        src/mcp/"]
        ORCHESTRATOR["Orchestrator Pipeline
        src/orchestrator/"]
        CORRECTION["Self-Correction
        src/correction-memory/"]
        CAPABILITY["Autonomous Capabilities
        src/capability/ + src/router/ + src/security/ + ..."]
    end

    subgraph "packages/app"
        WEB_UI["SolidJS + Vite SPA
        Entry: src/index.ts"]
        WEB_PAGES["Pages: home, session,
        directory-layout, error"]
        WEB_COMP["35+ Components
        dialogs, file tree, prompt input"]
        WEB_CTX["Context Providers
        command palette, i18n, server"]
        WEB_E2E["Playwright E2E Tests
        src/e2e/"]
    end

    subgraph "packages/ui"
        UI_LIB["@opencode-ai/ui
        Shared SolidJS Components"]
        UI_EXPORTS["Exports: components,
        i18n, diff viewer, hooks,
        styles (Tailwind), theme, icons"]
    end

    subgraph "packages/sdk/js"
        SDK_TS["@opencode-ai/sdk
        TypeScript client library"]
        SDK_GEN["Generated from OpenAPI
        v2/client, v2/server"]
    end

    subgraph "Desktop"
        TAURI["packages/desktop
        Tauri v2 Rust shell"]
        ELECTRON["packages/desktop-electron
        Three-process architecture"]
    end

    subgraph "Console"
        CONSOLE_APP["console/app
        SolidJS admin SPA"]
        CONSOLE_CORE["console/core
        Backend + Drizzle migrations"]
        CONSOLE_FN["console/function
        Cloudflare Workers"]
    end

    subgraph "Plugin"
        PLUGIN_SDK["packages/plugin
        @opencode-ai/plugin
        Agent plugin framework"]
    end

    ROOT --> CORE
    ROOT --> WEB_UI
    ROOT --> UI_LIB
    ROOT --> SDK_TS
    ROOT --> TAURI
    ROOT --> ELECTRON
    ROOT --> PLUGIN_SDK
    CORE --> API_SRV
    CORE --> CLI_LYR
    CORE --> TUI_LYR
    CORE --> SESSION_MOD
    CORE --> TOOL_SYS
    CORE --> MCP_INT
    CORE --> ORCHESTRATOR
    CORE --> CORRECTION
    CORE --> CAPABILITY
    TUI_LYR --> UI_LIB
    WEB_UI --> UI_LIB
```

---

## 3. Orchestrator Mode — 5-Phase Pipeline

The Orchestrator is a deterministic pipeline that transforms user intent into a verified build plan.

### 3.1 Pipeline Overview

```mermaid
graph LR
    USER((User Request)) --> PHASE0

    subgraph "Phase 0: ROUTING"
        PHASE0["router agent
        Classifies intent
        Maps to optimal model"]
    end

    PHASE0 --> PHASE1

    subgraph "Phase 1: ANALYSIS"
        PHASE1["analyzer agent
        Deep-scans request + project
        Produces State of Play report"]
    end

    PHASE1 --> PHASE2

    subgraph "Phase 2: DISCOVERY"
        PHASE2["skill-librarian
        Queries available skills
        Selects relevant ones"]
    end

    PHASE2 --> PHASE3

    subgraph "Phase 3: READINESS"
        PHASE3["system-env
        Checks host tool availability
        Reports missing prerequisites"]
    end

    PHASE3 --> PHASE4

    subgraph "Phase 4: PLANNING"
        PHASE4["architect
        Updates AGENTS.md
        Writes implementation plan"]
    end

    PHASE4 --> PHASE5

    subgraph "Phase 5: TRANSITION"
        PHASE5["Orchestrator-Main
        Reviews plan with user
        Executes mode_swap"]
    end

    PHASE5 -->|mode_swap| BUILD_MODE["➡ BUILD MODE"]
    PHASE5 -->|User rejects| REVISE["↺ Revise Plan"]
    REVISE --> PHASE4
```

### 3.2 Module-to-Role Mapping & Fallback Chain

```mermaid
graph TB
    subgraph "Routing Table"
        LA["Logic & Math Architect
        DeepSeek Reasoner
        Complex reasoning, algorithms, architecture"]
        SO["Strategic Orchestrator
        MiniMax M2.5 (free)
        Task planning, multi-agent coordination"]
        AP["Alternative Planner
        MiniMax M2.5 Free
        Secondary planning, fallback"]
        SCB["Senior Code Builder
        Llama 3.3 70B Instruct (free)
        Production code, unit tests"]
        MLV["Micro-Logic Verifier
        LFM2.5-1.2B-Thinking (free)
        Fast logic checks"]
        PE["Prompt Engineer
        Gemma 3 27B (free)
        Prompt optimization"]
        CI["Context Integrator
        Gemma 4 31B (free)
        Large context merging"]
        CFD["Creative Feature Designer
        GLM 4.5 Air (free)
        UI/UX logic design"]
        DE["Documentation Expert
        Elephant (free)
        READMEs, technical docs"]
        LCA["Legacy Code Analyst
        Big Pickle
        Skill extraction, code archaeology"]
        FP["Fast Prototyping
        DeepSeek Chat
        General queries, boilerplate"]
        SBA["Security & Bug Auditor
        Nemotron 3 Super Free
        CVE scanning, security auditing"]
    end

    subgraph "Fallback Chain"
        F1["Primary: MiniMax M2.5 (free)"]
        F2["Secondary: MiniMax M2.5 Free"]
        F3["Tertiary: DeepSeek Reasoner"]
        F4["Emergency: DeepSeek Chat"]
    end

    F1 --> F2 --> F3 --> F4
```

### 3.3 Orchestrator State Machine & Tool Interactions

```mermaid
stateDiagram-v2
    [*] --> Inactive
    Inactive --> Phase0_Routing: set_active=true

    Phase0_Routing --> Phase1_Analysis: Router complete
    Phase0_Routing --> Phase0_Routing: Multi-task queue

    Phase1_Analysis --> Phase2_Discovery: State of Play recorded
    Phase1_Analysis --> Phase1_Analysis: Need more info

    Phase2_Discovery --> Phase3_Readiness: Skills selected
    Phase2_Discovery --> Phase2_Discovery: No relevant skills

    Phase3_Readiness --> Phase4_Planning: Tool status reported

    Phase4_Planning --> Phase5_Transition: Plan path recorded
    Phase4_Planning --> Phase4_Planning: Plan rejected

    Phase5_Transition --> Build: mode_swap (approved)
    Phase5_Transition --> Phase4_Planning: User rejected

    Build --> [*]

    state Build {
        [*] --> Executing
        Executing --> Security_Review
        Security_Review --> Executing: Fix required
        Security_Review --> [*]: SECURITY_PASSED
    end

    note right of Phase0_Routing
        Tools: task(router)
        + orchestrator_state
    end note

    note right of Phase1_Analysis
        Tools: task(analyzer)
        + orchestrator_state
    end note

    note right of Phase2_Discovery
        Tools: task(skill-librarian)
        + orchestrator_state
    end note

    note right of Phase3_Readiness
        Tools: task(system-env)
        + tool_check
        + orchestrator_state
    end note

    note right of Phase4_Planning
        Tools: task(architect)
        + orchestrator_state
    end note

    note right of Phase5_Transition
        Tools: mode_swap
        + orchestrator_state
        + question (user review)
    end note
```

---

## 4. Build Mode — Session Processing Loop

Build mode is the default execution mode. It runs an LLM-powered tool-calling loop with security self-correction.

### 4.1 Main Processing Loop

```mermaid
sequenceDiagram
    participant User
    participant SessionProcessor
    participant LLM
    participant ToolRegistry
    participant Tools
    participant Provider

    User->>SessionProcessor: Send message
    SessionProcessor->>Agent: Get agent definition
    SessionProcessor->>LLM: Create stream
    LLM->>Provider: Call LLM API
    Provider-->>LLM: Stream response

    loop Tool Execution Loop
        LLM-->>SessionProcessor: Tool call detected
        SessionProcessor->>ToolRegistry: Execute tool
        ToolRegistry->>Tools: Run specific tool
        Tools-->>ToolRegistry: Tool result
        ToolRegistry-->>SessionProcessor: Structured output
        SessionProcessor->>LLM: Feed tool result back

        alt Security Review Active
            SessionProcessor->>SecurityExpert: Review code
            SecurityExpert-->>SessionProcessor: Vulnerabilities
            SessionProcessor->>LLM: Request fixes
            LLM-->>SessionProcessor: Corrected output
        end

        alt Compaction Needed
            SessionProcessor->>CompactionAgent: Compact
            CompactionAgent-->>SessionProcessor: Compressed context
        end

        alt Overflow Triggered
            SessionProcessor->>SessionRetry: Handle overflow
            SessionRetry-->>SessionProcessor: Retry
        end
    end

    LLM-->>SessionProcessor: Final response
    SessionProcessor-->>User: Deliver response

    Note over SessionProcessor: Doom loop detection (threshold: 3)
```

### 4.2 Tool System Architecture

```mermaid
graph TB
    subgraph "Tool Registry (src/tool/registry.ts)"
        REG["Tool Registry
        Zod schema + Effect execute"]
    end

    subgraph "Core Tools"
        READ["read / File reading"]
        WRITE["write / File writing"]
        EDIT["edit / String replacement"]
        BASH["bash / Shell execution"]
        GLOB["glob / File pattern match"]
        GREP["grep / Content search"]
    end

    subgraph "AI & Agent Tools"
        TASK["task / Launch subagent"]
        QUESTION["question / Ask user"]
        WEBFETCH["webfetch / Web fetch"]
        WEBSRCH["websearch / Web search"]
        CODESRCH["codesearch / Code search"]
    end

    subgraph "Orchestrator Tools"
        ORCH_ST["orchestrator_state"]
        MODE_SWAP["mode_swap"]
        TOOL_CHK["tool_check"]
    end

    subgraph "Dev Tools"
        APPLY_PATCH["apply_patch"]
        LSP["lsp / Language server"]
        PLAN["plan / Plan ops"]
        TODO["todowrite / Task tracking"]
        SKILL["skill / Load skill"]
        MEM_SRCH["memory_search"]
    end

    subgraph "Security Tools"
        SEC_REVIEW["security_review"]
        TRUNCATE["truncate"]
    end

    REG --> READ
    REG --> WRITE
    REG --> EDIT
    REG --> BASH
    REG --> GLOB
    REG --> GREP
    REG --> TASK
    REG --> QUESTION
    REG --> WEBFETCH
    REG --> WEBSRCH
    REG --> CODESRCH
    REG --> ORCH_ST
    REG --> MODE_SWAP
    REG --> TOOL_CHK
    REG --> APPLY_PATCH
    REG --> LSP
    REG --> PLAN
    REG --> TODO
    REG --> SKILL
    REG --> MEM_SRCH
    REG --> SEC_REVIEW
    REG --> TRUNCATE
```

---

## 5. Plan Mode

In Plan mode, all edit/write tools are **denied** except for `.opencode/plans/*.md`.

```mermaid
graph TB
    subgraph "Plan Mode (Permission-constrained)"
        ENTER["Enter Plan Mode
        plan_enter: allow"]
        RESEARCH["Research & Analysis
        read: allow | grep: allow
        glob: allow | bash: allow"]
        PLAN_WRITE["Write Plan
        edit: ALLOW only on
        .opencode/plans/*.md"]
        REVIEW["Review with User
        question: allow"]
        EXIT["Exit Plan Mode
        plan_exit: allow"]
    end

    subgraph "Denied Operations"
        DENY_EDIT["edit: deny on
        non-plan files"]
        DENY_WRITE["write: deny"]
        DENY_PATCH["apply_patch: deny"]
    end

    ENTER --> RESEARCH
    RESEARCH --> PLAN_WRITE
    PLAN_WRITE --> REVIEW
    REVIEW -->|Accepted| EXIT
    REVIEW -->|Revise| RESEARCH
    RESEARCH -.-> DENY_EDIT
    RESEARCH -.-> DENY_WRITE
    RESEARCH -.-> DENY_PATCH
```

---

## 6. Security Self-Correction Loop

```mermaid
graph TB
    subgraph "Correction Memory Store"
        CM_INDEX["CorrectionIndex
        Compound-indexed by
        vuln type/severity/module"]
        CM_ENTRIES["CorrectionEntry[]
        Persistent JSON file store"]
        CM_STATS["CorrectionStats
        Aggregated statistics"]
    end

    subgraph "Security Review Pipeline"
        GEN["Code Generated
        by LLM Agent"]
        SEC_REV["Security Review
        src/tool/security_review.ts"]
        VULN_FOUND{Any vulnerabilities?}
        FIX_REQ["Inject Fix Requirements
        back into LLM"]
        SEC_PASSED["SECURITY_PASSED"]
    end

    subgraph "Memory Search"
        MEM_SRCH_TOOL["memory_search tool
        Full-text search over
        past corrections"]
        QUERY["Query correction history
        before generating code"]
        AVOID["Avoid repeating
        past mistakes"]
    end

    GEN --> SEC_REV
    SEC_REV --> VULN_FOUND
    VULN_FOUND -->|Yes| FIX_REQ
    VULN_FOUND -->|No| SEC_PASSED
    FIX_REQ --> GEN

    SEC_REV --> CM_ENTRIES
    QUERY --> MEM_SRCH_TOOL
    QUERY --> AVOID

    subgraph "Scanning Patterns"
        EVAL["eval() usage"]
        INNER_HTML["innerHTML assignment"]
        EXEC["exec() calls"]
        SECRETS["Hardcoded secrets"]
        NEW_FUNC["new Function()"]
        DOC_WRITE["document.write()"]
    end

    SEC_REV --- EVAL
    SEC_REV --- INNER_HTML
    SEC_REV --- EXEC
    SEC_REV --- SECRETS
    SEC_REV --- NEW_FUNC
    SEC_REV --- DOC_WRITE

    subgraph "Nemotron Audit Loop"
        NEMO_START["DeepSeek Reasoner
        completes function block"]
        NEMO_AUDIT["Nemotron 3 Super Free
        scans for vulnerabilities"]
        NEMO_ISSUES{Issues found?}
        NEMO_FIX["Pass Fix Requirements
        back to Reasoner"]
        NEMO_DONE["SECURITY_PASSED signal"]
    end

    NEMO_START --> NEMO_AUDIT
    NEMO_AUDIT --> NEMO_ISSUES
    NEMO_ISSUES -->|Yes| NEMO_FIX
    NEMO_ISSUES -->|No| NEMO_DONE
    NEMO_FIX --> NEMO_START
```

---

## 7. Provider & Model System

```mermaid
graph TB
    subgraph "Provider Registry"
        PROVIDER["Provider Interface
        src/provider/provider.ts"]
    end

    subgraph "Supported Providers"
        OPENAI["OpenAI / GPT-4o, o3"]
        ANTHROPIC["Anthropic / Claude"]
        GOOGLE["Google / Gemini 2.5"]
        AWS["AWS Bedrock"]
        AZURE["Azure OpenAI"]
        GROQ["Groq / Llama, Mixtral"]
        MISTRAL["Mistral AI"]
        TOGETHER["Together AI"]
        XAI["xAI / Grok"]
        PERPLEXITY["Perplexity"]
        DEEPINFRA["DeepInfra"]
        CEREBRAS["Cerebras"]
        COHERE["Cohere"]
        OPENROUTER["OpenRouter"]
        LOCAL["Local / Ollama, LM Studio"]
    end

    subgraph "Selection"
        DEF_MODEL["Default Model"]
        MODELS_DB["Models List"]
        SMART_ROUTER["Smart Router"]
    end

    subgraph "Capability Router"
        CAP_ROUTER["src/router/router.ts
        Keyword-based classifier"]
        COMPLEXITY["Complexity Formula
        tokens*0.4 + code*0.3 + depth*0.3"]
        CAP_SELECTOR["Capability Selector"]
    end

    PROVIDER --> OPENAI & ANTHROPIC & GOOGLE & AWS
    PROVIDER --> AZURE & GROQ & MISTRAL & TOGETHER
    PROVIDER --> XAI & PERPLEXITY & DEEPINFRA
    PROVIDER --> CEREBRAS & COHERE & OPENROUTER & LOCAL
    PROVIDER --> DEF_MODEL & MODELS_DB
    SMART_ROUTER --> CAP_ROUTER
    CAP_ROUTER --> COMPLEXITY & CAP_SELECTOR
```

---

## 8. MCP (Model Context Protocol) Integration

```mermaid
graph TB
    subgraph "MCP Service (src/mcp/index.ts)"
        MCP_SVC["MCP.Service
        Effect-TS based
        Client lifecycle management"]
        STATUS_MGR["Status Manager
        connected | disabled |
        failed | needs_auth |
        needs_client_registration"]
        HEALTH_MON["Health Monitor
        30s interval pings
        3 strikes => dead"]
    end

    subgraph "Transport Layer"
        STDIO["StdioClientTransport
        Local processes"]
        SSE["SSEClientTransport
        Server-Sent Events"]
        STREAM_HTTP["StreamableHTTPClientTransport
        Modern HTTP streaming"]
    end

    subgraph "Error Handling"
        CATEGORIZE["Categorize: connection
        protocol | timeout | init"]
        FORMAT["Format: user-friendly
        messages per error type"]
        SUGGEST["Suggest: actionable
        next steps per category"]
    end

    subgraph "Validation"
        HEALTH_CHECK["McpValidation.health()"]
        REQ_HEALTHY["requireHealthy()"]
        VALID_EXEC["validateAndExecute()"]
    end

    subgraph "OAuth Flow"
        OAUTH_PROV["McpOAuthProvider"]
        OAUTH_CALL["McpOAuthCallback"]
        MCP_AUTH["McpAuth"]
    end

    subgraph "Health Monitoring"
        PING["Client ping() / 30s"]
        CONSEC_FAIL["Consecutive failures"]
        DEAD["Mark dead after 3"]
        TOAST["Toast notification"]
    end

    MCP_SVC --> STDIO & SSE & STREAM_HTTP
    MCP_SVC --> STATUS_MGR & HEALTH_MON
    MCP_SVC --> OAUTH_PROV & OAUTH_CALL & MCP_AUTH
    MCP_SVC --> HEALTH_CHECK & REQ_HEALTHY & VALID_EXEC
    MCP_SVC --> CATEGORIZE & FORMAT & SUGGEST
    HEALTH_MON --> PING --> CONSEC_FAIL
    CONSEC_FAIL -->|3 failures| DEAD --> TOAST
```

---

## 9. API Server Architecture

```mermaid
graph TB
    subgraph "Hono Server (src/server/server.ts)"
        SERVER["Hono App / Middleware"]
        CORS["CORS"]
        B_AUTH["Basic Auth"]
        COMPRESS["Compression"]
        ERR_HANDLER["Error Handler"]
        WS["WebSocket / @hono/node-ws"]
    end

    subgraph "Route Modules"
        ROUTER["Router
        src/server/router.ts"]
        SESSION_R["Session Routes"]
        MCP_R["MCP Routes"]
        PROJECT_R["Project Routes"]
        CONFIG_R["Config Routes"]
        PROVIDER_R["Provider Routes"]
        PTY_R["PTY Routes"]
        FILE_R["File Routes"]
        EVENT_R["Event Routes"]
    end

    subgraph "Instances"
        INSTANCE["Instance
        Per-workspace server"]
        INST_STATE["InstanceState
        ScopedCache per dir"]
    end

    SERVER --> ROUTER
    ROUTER --> INSTANCE
    ROUTER --> SESSION_R & MCP_R & PROJECT_R
    ROUTER --> CONFIG_R & PROVIDER_R & PTY_R
    ROUTER --> FILE_R & EVENT_R
    INSTANCE --> INST_STATE
```

---

## 10. Autonomous Capability System

```mermaid
graph TB
    subgraph "Capability Modules"
        ROUTER_MOD["Router
        Keyword + complexity classifier"]
        CAP_REG["Capability Registry"]
        CAP_LOAD["Capability Loader (lazy)"]
        CAP_ENG["Capability Engine"]
    end

    subgraph "Service Modules"
        SECURITY["Security Scanner
        Regex + CVE + AST"]
        API_INTEL["API Intelligence
        JSON->Types, OpenAPI"]
        SIMULATION["Simulation
        Virtual FS, dry-run"]
        REACTIVE["Reactive Pipeline
        Composable steps + scheduler"]
    end

    subgraph "Learning System"
        MEMORY["Memory Store
        TF-IDF vector + SQLite"]
        REWARD["Reward: 0.6*success
        + 0.2*latency + 0.2*cost
        - 0.5*failure"]
        OPTIMIZER["Optimizer
        EMA weight adjustment"]
    end

    subgraph "Reflection"
        CRITIQUE["Critique
        Post-exec analysis"]
        IMPROVE["Improve
        Suggestion generator"]
    end

    subgraph "Integration"
        CAP_INTEG["Session Integration
        src/session/capability-integration.ts"]
        SMART_ROUTER_INT["Smart Router
        src/provider/smart-router.ts"]
    end

    ROUTER_MOD --> CAP_REG --> CAP_LOAD --> CAP_ENG
    CAP_ENG --> SECURITY & API_INTEL & SIMULATION & REACTIVE
    CAP_ENG --> MEMORY --> REWARD --> OPTIMIZER
    CAP_ENG --> CRITIQUE --> IMPROVE
    CAP_INTEG --> ROUTER_MOD & SMART_ROUTER_INT
```

---

## 11. Data Flow — Complete Request Lifecycle

```mermaid
sequenceDiagram
    participant User
    participant Router
    participant Orchestrator
    participant Analyzer
    participant SkillLib
    participant SysEnv
    participant Architect
    participant BuildAgent
    participant Provider

    Note over User,BuildAgent: === ORCHESTRATOR MODE ===

    User->>Router: Submit request
    Router->>Router: Classify intent
    Router-->>Orchestrator: Routing decision

    Orchestrator->>Analyzer: task(analyzer)
    Analyzer->>Analyzer: Deep-scan project state
    Analyzer-->>Orchestrator: State of Play report
    Orchestrator->>Orchestrator: orchestrator_state(update_report)

    Orchestrator->>SkillLib: task(skill-librarian)
    SkillLib->>SkillLib: Query available skills
    SkillLib-->>Orchestrator: Selected skills list

    Orchestrator->>SysEnv: task(system-env)
    SysEnv->>SysEnv: Check host tools
    SysEnv-->>Orchestrator: Tool availability report

    Orchestrator->>Architect: task(architect)
    Architect->>Architect: Write implementation plan
    Architect-->>Orchestrator: Plan path

    Orchestrator->>User: Review plan
    User-->>Orchestrator: Approve

    Orchestrator->>Orchestrator: mode_swap(plan_path)

    Note over User,BuildAgent: === BUILD MODE ===

    Orchestrator->>BuildAgent: Switch to build

    loop LLM Tool-Calling Loop
        BuildAgent->>Provider: stream LLM
        Provider-->>BuildAgent: Response + tool calls
        alt Has tool calls
            BuildAgent->>ToolRegistry: Execute tool
            ToolRegistry-->>BuildAgent: Tool result
            BuildAgent->>Provider: Feed back
        end
        alt Self-Correction Active
            BuildAgent->>SecurityExpert: Review
            SecurityExpert-->>BuildAgent: Issues
            BuildAgent->>Provider: Request fixes
            Provider-->>BuildAgent: Corrected output
        end
    end

    BuildAgent-->>User: Final response + changes
```

---

## 12. Conflict Resolution Rules

```mermaid
graph LR
    subgraph "Pre-Dispatch Consult"
        STRAT_ORCH["Strategic Orchestrator"]
        COMPLEX_CHECK{Complexity > 50?}
        LOGIC_ARCH["Logic & Math Architect"]
        CODE_BUILD["Senior Code Builder"]
    end

    STRAT_ORCH --> COMPLEX_CHECK
    COMPLEX_CHECK -->|Yes| LOGIC_ARCH --> CODE_BUILD
    COMPLEX_CHECK -->|No| CODE_BUILD

    subgraph "Security Veto"
        CODE_GEN["Generated Code"]
        SEC_AUDIT["Nemotron 3 Super Free"]
        VETO_CHECK{Has vulnerabilities?}
        FIX_REQ["Fix Requirements sent back"]
        SEC_PASS["SECURITY_PASSED"]
    end

    CODE_GEN --> SEC_AUDIT --> VETO_CHECK
    VETO_CHECK -->|Yes| FIX_REQ --> CODE_GEN
    VETO_CHECK -->|No| SEC_PASS

    subgraph "Skill Infusion"
        PH4["Phase 4 Start"]
        LCA2["Big Pickle / LCA"]
        VEC["Vectorized Skills"]
        SO2["Strategic Orchestrator"]
    end

    PH4 --> LCA2 --> VEC --> SO2
```

---

## 13. Command & State Matrix

```mermaid
graph TB
    subgraph "CLI Commands"
        RUN["opencode / default / TUI"]
        SERVE["opencode serve / API :4096"]
        WEB["opencode web / Server+browser"]
        MCP_CMD["opencode mcp"]
        PLAN_CMD["opencode plan"]
    end

    subgraph "MCP Subcommands"
        MCP_LIST["mcp list|ls"]
        MCP_ADD["mcp add"]
        MCP_AUTH["mcp auth"]
        MCP_DEBUG["mcp debug"]
        MCP_LOGOUT["mcp logout"]
    end

    subgraph "Build Commands"
        INSTALL["bun install"]
        DEV["bun dev"]
        TYPE_CK["bun typecheck"]
        TEST_CI["bun turbo test:ci"]
        DB_GEN["bun run db generate"]
    end

    subgraph "Orchestrator State Actions"
        REPORT["action: report"]
        UPD_PHASE["action: update_phase"]
        UPD_RPT["action: update_report"]
        SET_ACT["action: set_active"]
        RESET["action: reset"]
        SET_PLAN["action: set_plan_path"]
        SET_MODE["action: set_mode"]
    end

    RUN --> TUI & CLI
    SERVE --> API
    MCP_CMD --> MCP_LIST & MCP_ADD & MCP_AUTH & MCP_DEBUG & MCP_LOGOUT
```

---

## 14. Infrastructure & Deployment

```mermaid
graph TB
    subgraph "SST v3 Infrastructure"
        SST_CONFIG["sst.config.ts"]
        INFRA_APP["infra/app.ts / API + web"]
        INFRA_CONSOLE["infra/console.ts"]
        INFRA_ENT["infra/enterprise.ts"]
        INFRA_SECRET["infra/secret.ts"]
        INFRA_STAGE["infra/stage.ts"]
    end

    subgraph "Cloudflare"
        CF_WORKER["Workers / API"]
        CF_PAGES["Pages / Web UI"]
        CF_R2["R2 / Storage"]
        CF_KV["KV / Key-value"]
        CF_D1["D1 / SQLite edge"]
        CF_AI["Workers AI"]
    end

    subgraph "CI/CD (GitHub Actions)"
        CI_TEST["test.yml"]
        CI_PUBLISH["publish.yml"]
        CI_GEN["generate.yml"]
        CI_OC["opencode.yml"]
    end

    SST_CONFIG --> INFRA_APP & INFRA_CONSOLE & INFRA_ENT
    INFRA_APP --> CF_WORKER & CF_PAGES & CF_R2
    INFRA_CONSOLE --> CF_KV & CF_D1
    CI_TEST --> CF_WORKER
    CI_PUBLISH --> INFRA_APP
```

---

## Legend

| Icon | Meaning |
|------|---------|
| 📦 | Package / Module |
| 🔧 | Tool / Utility |
| 🤖 | Agent / AI Module |
| 🔄 | Process / Loop |
| ⚡ | Event / Stream |
| 🗄️ | Storage / Database |
| 🌐 | API / Network |
| 🛡️ | Security |

---

*This diagram is generated from the OpenCode codebase structure and configuration files. For the most accurate and up-to-date information, always refer to the source code.*
