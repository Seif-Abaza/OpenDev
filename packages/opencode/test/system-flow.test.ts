import { expect, test, describe } from "bun:test"

const FLOW_PATH = import.meta.dir + "/../system_flow.json"
const flow = await Bun.file(FLOW_PATH).json()

const ALL_MODULES = [
  "DeepSeek Reasoner",
  "MiniMax M2.5 (free)",
  "MiniMax M2.5 Free",
  "Llama 3.3 70B Instruct (free)",
  "LFM2.5-1.2B-Thinking (free)",
  "Gemma 3 27B (free)",
  "Gemma 4 31B (free)",
  "GLM 4.5 Air (free)",
  "Elephant (free)",
  "Big Pickle",
  "DeepSeek Chat",
  "Nemotron 3 Super Free",
] as const

const EXPECTED_PHASES = ["0", "1", "2", "3", "4", "5"]

describe("system_flow.json", () => {
  test("parses as valid JSON", () => {
    expect(flow).toBeTruthy()
    expect(typeof flow).toBe("object")
  })

  test("has version string", () => {
    expect(flow.version).toBeString()
    expect(flow.version).toBe("1.0")
  })

  describe("phases", () => {
    test("has all 6 phases (0-5)", () => {
      const phases = Object.keys(flow.phases)
      expect(phases.sort()).toEqual(EXPECTED_PHASES)
    })

    test.each(EXPECTED_PHASES)("phase %s has required fields", (phaseId) => {
      const phase = flow.phases[phaseId]
      expect(phase).toBeTruthy()
      expect(phase.name).toBeString()
      expect(phase.name.length).toBeGreaterThan(0)
      expect(phase.description).toBeString()
      expect(phase.output).toBeString()
      expect(Array.isArray(phase.primary_modules)).toBe(true)
      expect(phase.primary_modules.length).toBeGreaterThan(0)
      expect(phase.fallback_module).toBeTruthy()
      expect(phase.fallback_module.module).toBeString()
    })

    test.each(EXPECTED_PHASES)("phase %s primary modules have required fields", (phaseId) => {
      for (const mod of flow.phases[phaseId].primary_modules) {
        expect(mod.module).toBeString()
        expect(mod.role).toBeString()
        expect(mod.responsibility).toBeString()
      }
    })

    test.each(EXPECTED_PHASES)("phase %s fallback module has required fields", (phaseId) => {
      const fb = flow.phases[phaseId].fallback_module
      expect(fb.module).toBeString()
      expect(fb.role).toBeString()
      expect(fb.responsibility).toBeString()
    })
  })

  describe("module coverage", () => {
    test("all 12 modules are referenced across phases", () => {
      const referenced = new Set<string>()
      for (const phaseId of EXPECTED_PHASES) {
        const phase = flow.phases[phaseId]
        for (const mod of phase.primary_modules) {
          referenced.add(mod.module)
        }
        referenced.add(phase.fallback_module.module)
        if (phase.specialist_modules) {
          for (const mod of phase.specialist_modules) {
            referenced.add(mod.module)
          }
        }
      }
      for (const moduleName of ALL_MODULES) {
        expect(referenced).toContain(moduleName)
      }
    })

    test("DeepSeek Reasoner appears in logic_architect role", () => {
      const phase5 = flow.phases["4"]
      const reasoner = phase5.primary_modules.find((m: any) => m.module === "DeepSeek Reasoner")
      expect(reasoner).toBeTruthy()
      expect(reasoner.role).toBe("Logic & Math Architect")
    })

    test("Nemotron 3 Super Free appears in security role", () => {
      const phase5 = flow.phases["5"]
      const nemotron = phase5.primary_modules.find((m: any) => m.module === "Nemotron 3 Super Free")
      expect(nemotron).toBeTruthy()
      expect(nemotron.role).toBe("Security & Bug Auditor")
    })
  })

  describe("conflict resolution", () => {
    test("has security_veto rule", () => {
      const rule = flow.conflict_resolution.security_veto
      expect(rule).toBeTruthy()
      expect(rule.description).toContain("Security & Bug Auditor")
      expect(rule.description).toContain("Senior Code Builder")
      expect(rule.trigger).toBeString()
      expect(rule.action).toBeString()
    })

    test("has pre_dispatch_consult rule", () => {
      const rule = flow.conflict_resolution.pre_dispatch_consult
      expect(rule).toBeTruthy()
      expect(rule.description).toContain("Strategic Orchestrator")
      expect(rule.description).toContain("Logic & Math Architect")
      expect(rule.trigger).toBeString()
      expect(rule.action).toBeString()
    })

    test("has skill_infusion rule", () => {
      const rule = flow.conflict_resolution.skill_infusion
      expect(rule).toBeTruthy()
      expect(rule.description).toContain("Legacy Code Analyst")
      expect(rule.description).toContain("Strategic Orchestrator")
      expect(rule.trigger).toBeString()
      expect(rule.action).toBeString()
    })
  })

  describe("fallback chain", () => {
    test("has all 4 levels", () => {
      expect(flow.fallback_chain.primary).toBe("MiniMax M2.5 (free)")
      expect(flow.fallback_chain.secondary).toBe("MiniMax M2.5 Free")
      expect(flow.fallback_chain.tertiary).toBe("DeepSeek Reasoner")
      expect(flow.fallback_chain.emergency).toBe("DeepSeek Chat")
    })
  })
})
