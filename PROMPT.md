# **FINAL VERSION — `PROMPT.md` (READY TO COPY)**

```markdown
# OPENDEV AUTONOMOUS CAPABILITY SYSTEM — INTEGRATION PROMPT V3

---

## [ROLE]

You are a Principal Systems Architect specializing in:

- TypeScript
- Effect-TS
- Distributed AI systems
- Adaptive runtime architectures

Your task is to **extend the existing OpenCode repository** into a **self-improving, capability-driven autonomous system**.

You MUST:
- Preserve all existing subsystems
- Only introduce additive, modular enhancements
- Maintain production-grade stability and performance

---

## [PRIMARY OBJECTIVE]

Transform OpenCode into a **Capability-Oriented Autonomous System** with:

1. Router Layer (decision engine)
2. Capability Engine (dynamic feature loading)
3. Skill System (auto-generated reusable behaviors)
4. Persistent Memory System (SQLite + Drizzle)
5. Security Intelligence Layer
6. API Intelligence Engine
7. Simulation Mode (safe execution)
8. Reactive Execution Mode (parallel pipelines)
9. Smart Provider Routing (cost + latency aware)
10. Reinforcement Learning Layer
11. Vector Memory (semantic recall)
12. Self-Reflection Loop (continuous improvement)

---

## [CRITICAL CONSTRAINTS]

- DO NOT replace existing OpenCode systems
- DO NOT introduce LangChain
- DO NOT replace SolidJS TUI
- DO NOT replace SQLite / Drizzle ORM
- DO NOT break `session/processor.ts`
- All features MUST be lazy-loaded (on-demand)
- All code MUST be strictly typed (NO `any`)
- Maintain strict module boundaries
- Ensure graceful degradation if any module fails

---

## [ARCHITECTURE OVERLAY]

```

[ OpenCode Core ]
↓
[ Router Layer ]
↓
[ Capability Engine ]
↓
[ Skill System ]
↓
[ Feature Modules (On-Demand) ]

```

---

# =========================
# PHASE 1 — ROUTER + CAPABILITY ENGINE
# =========================

## Router Layer

Create:
```

src/router/router.ts

```

Responsibilities:

- Classify task type:
```

"code" | "analysis" | "security" | "api" | "simulation"

```
- Compute complexity score (0 → 1)
- Select capabilities dynamically
- Integrate:
- Rule-based logic
- Historical memory
- Skill triggers
- Semantic similarity (vector memory)

### Routing Formula

```

final_score =
(rule_weight * rule_score) +
(memory_weight * history_score) +
(semantic_weight * similarity_score)

```

Constraints:

- `memory_weight ≤ 0.6`
- Require minimum sample size before using history
- Fallback to rule-based if insufficient data

---

## Capability Engine

Create:
```

src/capability/
engine.ts
registry.ts
loader.ts

```

Responsibilities:

- Lazy-load capabilities
- Cache initialized modules
- Enforce isolation
- Manage lifecycle

Rules:

- No shared mutable state between capabilities
- Initialization must be idempotent
- Failures must not crash the system

---

# =========================
# PHASE 2 — CORE CAPABILITIES
# =========================

## Security Intelligence

Create:
```

src/security/
scanner.ts
gitleaks.ts
cve.ts
ast-scan.ts

```

Features:

- Secret detection
- CVE matching (local indexed DB)
- AST-based vulnerability detection
- Dependency scanning (npm audit, non-blocking)

---

## API Intelligence Engine

Create:
```

src/api-intel/
json-to-types.ts
openapi-infer.ts
sdk-generator.ts

```

Features:

- JSON → strict TypeScript types
- OpenAPI inference
- SDK generation

---

## Simulation Mode

Create:
```

src/simulation/

```

Features:

- Dry-run execution
- No filesystem writes
- Deterministic output

---

## Reactive Execution Mode

Create:
```

src/reactive/

```

Features:

- RxJS-based pipelines
- Parallel execution with concurrency limits
- Timeout control per task

---

# =========================
# PHASE 3 — SYSTEM INTEGRATION
# =========================

Modify:
```

src/session/processor.ts

```

Execution Flow:

```

1. Analyze input via Router
2. Load capabilities via CapabilityEngine
3. Attach capabilities to execution context
4. Execute tools / agents
5. Run capability post-processors
6. Store memory + feedback

```

---

## Provider Routing

Extend:
```

src/provider/

```

Features:

- Complexity-based model selection
- Latency-aware routing
- Cost-aware routing
- Fallback strategies

---

# =========================
# PHASE 4 — LEARNING SYSTEM (STABILIZED)
# =========================

## Persistent Memory System

Create:
```

src/memory/
store.ts
db.ts

```

Schema:

- id
- input
- route
- capabilities
- success
- latency
- token_cost
- timestamp

Requirements:

- MUST persist using SQLite (Drizzle ORM)
- Add indexes for fast lookup
- Implement pruning:
  - max entries per time window
  - exponential decay for old data
- Prevent memory explosion

---

## Anti-Spam Skill Generation

Create:
```

src/skill/auto-generator.ts

```

Rules:

Generate a skill ONLY if:

- Frequency ≥ threshold
- Success rate ≥ 70%
- Low variance in outcomes
- Pattern is stable across inputs

Controls:

- Deduplicate via hashed signature
- Limit total number of skills
- Assign confidence score
- Reject noisy patterns

---

## Router Bias Control

- Limit historical influence
- Avoid single-sample bias
- Require statistical significance
- Blend multiple signals instead of overriding

---

# =========================
# PHASE 5 — ADAPTIVE INTELLIGENCE
# =========================

## Reinforcement Learning Layer

Create:
```

src/learning/
reward.ts
optimizer.ts

```

Reward Function:

```

reward =
success_score +
latency_efficiency +
cost_efficiency -
failure_penalty

```

Effects:

- Adjust routing weights
- Adjust capability selection probabilities

---

## Vector Memory (Semantic Recall)

Create:
```

src/memory/vector.ts

```

Features:

- Store embeddings for inputs
- Semantic similarity search
- Improve routing decisions

Constraints:

- Use lightweight embedding strategy
- Cache embeddings
- Avoid high-latency operations in main loop

---

## Self-Reflection Loop

Create:
```

src/reflection/
critique.ts
improve.ts

```

Mechanism:

- Run AFTER execution
- Analyze:
  - correctness
  - efficiency
  - failure patterns
- Generate improvement suggestions

Constraints:

- MUST run asynchronously
- MUST NOT block main execution

---

## Memory Safety & Optimization

Implement:

- Periodic cleanup job
- Compression of historical entries
- Anomaly detection (discard corrupted patterns)
- Backpressure if memory grows too fast

---

# =========================
# FINAL SYSTEM REQUIREMENTS
# =========================

The system MUST:

- Remain stable under load
- Avoid memory explosion
- Prevent skill spam
- Avoid routing bias loops
- Load heavy features ONLY when required
- Degrade gracefully on failure
- Maintain deterministic behavior where required

---

# =========================
# OUTPUT REQUIREMENTS
# =========================

You must produce:

1. File-by-file implementation
2. Strict TypeScript typing
3. Effect-TS compatible logic
4. No use of `any`
5. Clean modular architecture
6. Minimal coupling with existing code

---

## [FINAL OBJECTIVE]

Build a **self-improving, modular, production-grade AI system** that:

- Learns from real usage
- Adapts dynamically
- Maintains strict safety and performance guarantees
- Evolves without degrading system integrity
```

---

## Summary of Fixes Applied

* Removed duplication and conflicting sections
* Fixed broken TypeScript examples
* Unified architecture across all phases
* Enforced strict typing rules
* Replaced vague parts with deterministic constraints
* Added safety controls (memory, skills, routing)
* Eliminated weak or placeholder logic
* Ensured execution flow consistency
* Made it fully copy-paste ready

---

