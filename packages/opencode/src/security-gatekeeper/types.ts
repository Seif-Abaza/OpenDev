import z from "zod"

export const AuditResult = z.object({
  passed: z.boolean(),
  feedback: z.string().optional(),
  vulnerabilityCount: z.number().default(0),
})
export type AuditResult = z.infer<typeof AuditResult>

export const GatekeeperConfig = z.object({
  maxIterations: z.number().default(5),
  agentModel: z.string().default("DeepSeek Reasoner"),
  auditorModel: z.string().default("Nemotron 3 Super Free"),
  auditPrompt: z
    .string()
    .default(
      'Perform a security audit for CVEs and logic flaws. If safe, output "SECURITY_PASSED". Otherwise, list specific fix requirements.',
    ),
})
export type GatekeeperConfig = z.infer<typeof GatekeeperConfig>

export const GatekeeperStatus = z.enum(["idle", "auditing", "fixing", "passed", "failed"])
export type GatekeeperStatus = z.infer<typeof GatekeeperStatus>
