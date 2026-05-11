```markdown
# OpenCode Autonomous Agent Enhancement Prompt

## Objective
Upgrade the OpenCode system into a multi-agent self-improving architecture with hierarchical model routing and an autonomous self-correction loop.

---

## 1. Thinking Model Hierarchy (Model Routing Policy)

Implement a structured model selection strategy:

- Default execution models handle all standard tasks first.
- Only escalate to **DeepSeek Reasoner** when:
  - All primary models fail to solve the task.
  - The task requires deep multi-step reasoning beyond standard capabilities.

### Rule:
> DeepSeek Reasoner is the final fallback reasoning layer, not the default model.

This ensures:
- Reduced latency for simple tasks
- Lower computational cost
- Reserve high-cost reasoning only for failure cases

---

## 2. Autonomous Self-Correction Loop (Core Enhancement)

Introduce a closed-loop system that enables self-improvement during code generation.

### Agents Involved:

- **Coder Agent**
  - Responsible for generating initial implementation.

- **Security Expert Agent**
  - Automatically evaluates generated code for:
    - Vulnerabilities
    - Unsafe patterns
    - Logic flaws
    - Exploitable behavior

- **Controller Orchestrator**
  - Manages transitions between agents
  - Routes feedback back to Coder

---

## 3. Execution Flow (Self-Correction Pipeline)

### Step 1 — Code Generation
Coder produces initial implementation:
```

input → Coder → code_output

```

---

### Step 2 — Security Review
Automatically switch context:

```

code_output → Security Expert → analysis_report

```

Security Expert checks for:
- Injection risks
- Memory safety issues
- Logic inconsistencies
- Exploitable paths

---

### Step 3 — Conditional Feedback Loop

IF vulnerabilities are detected:

```

analysis_report → Controller → Coder (with fix instructions)

```

Coder regenerates improved version.

---

### Step 4 — Iteration Condition

Repeat loop until:
- No critical vulnerabilities remain OR
- Maximum iteration threshold is reached

---

## 4. System Behavior Transformation

This architecture converts OpenCode from:

> Single-pass code generation tool

Into:

> Autonomous multi-agent software engineering loop

---

## 5. Key Properties

- Self-healing code generation
- Dynamic role switching
- Built-in security validation
- Reduced human intervention
- Continuous improvement cycle

---

## 6. Optional Enhancement (Recommended)

Add logging layer:

- Track:
  - number of correction loops
  - types of vulnerabilities found
  - agent performance metrics

This enables future:
- learning-based optimization
- agent specialization tuning

---

## End State

The system behaves as a closed autonomous engineering unit:

Coder → Security Expert → Feedback Loop → Improved Coder → Final Safe Output
```

