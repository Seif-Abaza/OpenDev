import z from "zod"

export const VulnerabilitySeverity = z.enum(["low", "medium", "high", "critical"])
export type VulnerabilitySeverity = z.infer<typeof VulnerabilitySeverity>

export const CorrectionEntry = z.object({
  id: z.string(),
  timestamp: z.string(),
  sessionID: z.string(),
  vulnerability: z.object({
    type: z.string(),
    severity: VulnerabilitySeverity,
    location: z.string(),
  }),
  originalCode: z.string(),
  fixedCode: z.string(),
  outcome: z.enum(["success", "partial", "failure"]),
  iterationCount: z.number().int().nonnegative(),
  fileType: z.string(),
  module: z.string(),
  fixStrategy: z.string(),
})
export type CorrectionEntry = z.infer<typeof CorrectionEntry>

export const CorrectionIndex = z.object({
  byType: z.record(z.string(), z.array(z.string())),
  bySeverity: z.record(z.string(), z.array(z.string())),
  byModule: z.record(z.string(), z.array(z.string())),
  byFileType: z.record(z.string(), z.array(z.string())),
  byOutcome: z.record(z.string(), z.array(z.string())),
})
export type CorrectionIndex = z.infer<typeof CorrectionIndex>

export const CorrectionStats = z.object({
  totalEntries: z.number().int().nonnegative(),
  byType: z.record(z.string(), z.number().int().nonnegative()),
  byOutcome: z.record(z.string(), z.number().int().nonnegative()),
  avgIterations: z.number().nonnegative(),
})
export type CorrectionStats = z.infer<typeof CorrectionStats>
