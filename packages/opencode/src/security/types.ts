import z from "zod"

export const Severity = z.enum(["low", "medium", "high", "critical"])
export type Severity = z.infer<typeof Severity>

export const Finding = z.object({
  file: z.string(),
  line: z.number().optional(),
  column: z.number().optional(),
  message: z.string(),
  severity: Severity,
  rule: z.string(),
})
export type Finding = z.infer<typeof Finding>

export const SecurityReport = z.object({
  findings: z.array(Finding),
  summary: z.object({
    total: z.number(),
    critical: z.number(),
    high: z.number(),
    medium: z.number(),
    low: z.number(),
  }),
})
export type SecurityReport = z.infer<typeof SecurityReport>

export interface Dependency {
  name: string
  version: string
}

export const CveFinding = z.object({
  cve: z.string(),
  package: z.string(),
  severity: Severity,
  description: z.string(),
  fixedIn: z.string().optional(),
})
export type CveFinding = z.infer<typeof CveFinding>

export const AstFinding = z.object({
  file: z.string(),
  line: z.number(),
  column: z.number(),
  kind: z.string(),
  message: z.string(),
  severity: Severity,
})
export type AstFinding = z.infer<typeof AstFinding>
