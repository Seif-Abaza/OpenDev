import { expect, test, describe } from "bun:test"
import PROMPT_ROUTER from "../../src/agent/prompt/router.txt"

const MODULES = [
  { module: "DeepSeek Reasoner", role: "Logic & Math Architect", category: "logic_architect" },
  { module: "MiniMax M2.5 (free)", role: "Strategic Orchestrator", category: "strategic_orchestrator" },
  { module: "MiniMax M2.5 Free", role: "Alternative Planner", category: "alternative_planner" },
  { module: "Llama 3.3 70B Instruct (free)", role: "Senior Code Builder", category: "senior_code_builder" },
  { module: "LFM2.5-1.2B-Thinking (free)", role: "Micro-Logic Verifier", category: "micro_logic_verifier" },
  { module: "Gemma 3 27B (free)", role: "Prompt Engineer", category: "prompt_engineer" },
  { module: "Gemma 4 31B (free)", role: "Context Integrator", category: "context_integrator" },
  { module: "GLM 4.5 Air (free)", role: "Creative Feature Designer", category: "creative_feature_designer" },
  { module: "Elephant (free)", role: "Documentation Expert", category: "documentation_expert" },
  { module: "Big Pickle", role: "Legacy Code Analyst", category: "legacy_code_analyst" },
  { module: "DeepSeek Chat", role: "Fast Prototyping", category: "fast_prototyping" },
  { module: "Nemotron 3 Super Free", role: "Security & Bug Auditor", category: "security_auditor" },
]

describe("router prompt", () => {
  test("is not empty", () => {
    expect(PROMPT_ROUTER.length).toBeGreaterThan(100)
  })

  test("contains all 12 module names verbatim", () => {
    for (const { module } of MODULES) {
      expect(PROMPT_ROUTER).toContain(module)
    }
  })

  test("contains all 12 role names", () => {
    for (const { role } of MODULES) {
      expect(PROMPT_ROUTER).toContain(role)
    }
  })

  test("contains all 12 category identifiers", () => {
    for (const { category } of MODULES) {
      expect(PROMPT_ROUTER).toContain(category)
    }
  })

  test("mentions OpenDev as the system name", () => {
    expect(PROMPT_ROUTER).toContain("OpenDev")
  })

  test("describes itself as Dispatcher", () => {
    expect(PROMPT_ROUTER).toContain("Dispatcher")
  })

  describe("workflow logic rules", () => {
    test("contains pre-dispatch consult rule", () => {
      expect(PROMPT_ROUTER).toContain("Strategic Orchestrator must consult")
      expect(PROMPT_ROUTER).toContain("Logic & Math Architect")
    })

    test("contains security veto rule", () => {
      expect(PROMPT_ROUTER).toContain("Security & Bug Auditor has the final veto")
      expect(PROMPT_ROUTER).toContain("Senior Code Builder")
    })

    test("contains skill infusion rule", () => {
      expect(PROMPT_ROUTER).toContain("Legacy Code Analyst must provide")
      expect(PROMPT_ROUTER).toContain("Strategic Orchestrator")
    })

    test("contains fallback chain rule", () => {
      expect(PROMPT_ROUTER).toContain("Alternative Planner")
      expect(PROMPT_ROUTER).toContain("Strategic Orchestrator is unavailable")
    })
  })

  describe("output format", () => {
    test("defines single-task XML block", () => {
      expect(PROMPT_ROUTER).toContain("<single-task>")
      expect(PROMPT_ROUTER).toContain("</single-task>")
    })

    test("defines multi-task XML block", () => {
      expect(PROMPT_ROUTER).toContain("<multi-task>")
      expect(PROMPT_ROUTER).toContain("</multi-task>")
    })

    test("includes all required fields in output format", () => {
      const idx = PROMPT_ROUTER.indexOf("<single-task>")
      const end = PROMPT_ROUTER.indexOf("</single-task>", idx)
      const block = PROMPT_ROUTER.slice(idx, end)
      expect(block).toContain("category:")
      expect(block).toContain("module:")
      expect(block).toContain("role:")
      expect(block).toContain("task:")
      expect(block).toContain("confidence:")
    })
  })
})
