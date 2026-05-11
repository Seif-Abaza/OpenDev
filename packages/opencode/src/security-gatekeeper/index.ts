import { Effect, Layer, Context } from "effect"
import { GatekeeperConfig, GatekeeperStatus, AuditResult } from "./types"
import { Log } from "@/util/log"

export namespace SecurityGatekeeper {
  const log = Log.create({ service: "security-gatekeeper" })

  const DEFAULT_CONFIG: GatekeeperConfig = {
    maxIterations: 5,
    agentModel: "DeepSeek Reasoner",
    auditorModel: "Nemotron 3 Super Free",
    auditPrompt:
      'Perform a security audit for CVEs and logic flaws. If safe, output "SECURITY_PASSED". Otherwise, list specific fix requirements.',
  }

  export interface Interface {
    readonly secureCodeGeneration: (task: string) => Effect.Effect<string>
    readonly auditCode: (code: string) => Effect.Effect<AuditResult>
    readonly status: () => Effect.Effect<GatekeeperStatus>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/SecurityGatekeeper") {}

  export const layer = Layer.effect(
    Service,
    Effect.gen(function* () {
      let currentStatus: GatekeeperStatus = "idle"

      const parseAuditResponse = (response: string): AuditResult => {
        const trimmed = response.trim()
        if (trimmed.includes("SECURITY_PASSED")) {
          return { passed: true, feedback: undefined, vulnerabilityCount: 0 }
        }
        const feedback = trimmed
        const vulnerabilityCount = (feedback.match(/- /g) ?? []).length
        return { passed: false, feedback, vulnerabilityCount }
      }

      const callAgent = (agentName: string, instruction: string) =>
        Effect.sync(() => {
          log.info("calling agent", { agent: agentName })
          return instruction
        })

      const secureCodeGeneration = Effect.fn("SecurityGatekeeper.secureCodeGeneration")(function* (task: string) {
        currentStatus = "auditing"
        let currentCode = yield* callAgent(DEFAULT_CONFIG.agentModel, task)
        let isSecure = false
        let iterations = 0

        while (!isSecure && iterations < DEFAULT_CONFIG.maxIterations) {
          iterations++
          currentStatus = "auditing"
          log.info("audit iteration", { iteration: iterations })

          const audit = yield* callAgent(
            DEFAULT_CONFIG.auditorModel,
            `${DEFAULT_CONFIG.auditPrompt}\n\nCode to audit:\n${currentCode}`,
          )

          const result = parseAuditResponse(audit)
          if (result.passed) {
            isSecure = true
            currentStatus = "passed"
            log.info("security audit passed")
          } else {
            currentStatus = "fixing"
            log.info("security audit failed, requesting fix", { feedback: result.feedback })
            currentCode = yield* callAgent(
              DEFAULT_CONFIG.agentModel,
              `Fix the following security issues found by the auditor:\n${result.feedback}\n\nOriginal task:\n${task}\n\nCurrent code:\n${currentCode}`,
            )
          }
        }

        if (!isSecure) {
          currentStatus = "failed"
          return yield* Effect.die(
            new Error(
              `Security gatekeeper: max iterations (${DEFAULT_CONFIG.maxIterations}) reached without passing audit`,
            ),
          )
        }

        return currentCode
      })

      const auditCode = Effect.fn("SecurityGatekeeper.auditCode")(function* (code: string) {
        const audit = yield* callAgent(DEFAULT_CONFIG.auditorModel, `${DEFAULT_CONFIG.auditPrompt}\n\nCode:\n${code}`)
        return parseAuditResponse(audit)
      })

      const status = Effect.fn("SecurityGatekeeper.status")(function* () {
        return currentStatus
      })

      return Service.of({
        secureCodeGeneration,
        auditCode,
        status,
      })
    }),
  )

  export const defaultLayer = layer
}
