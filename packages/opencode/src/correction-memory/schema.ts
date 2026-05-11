import z from "zod"

export const CorrectionEntry = z.object({
  id: z.string(),
  timestamp: z.string(),
  sessionID: z.string(),
  vulnerability: z.object({
    type: z.string(),
    severity: z.enum(["low", "medium", "high", "critical"]),
    location: z.string(),
  }),
  originalCode: z.string(),
  fixedCode: z.string(),
  outcome: z.enum(["success", "partial", "failure"]),
  iterationCount: z.number(),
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
  totalEntries: z.number(),
  byType: z.record(z.string(), z.number()),
  byOutcome: z.record(z.string(), z.number()),
  avgIterations: z.number(),
})
export type CorrectionStats = z.infer<typeof CorrectionStats>
