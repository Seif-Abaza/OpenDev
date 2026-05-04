import z from "zod"

export const CritiqueReport = z.object({
  sessionId: z.string(),
  toolCallCount: z.number(),
  toolSuccessRate: z.number(),
  totalLatency: z.number(),
  errorCount: z.number(),
  errorTypes: z.array(z.string()),
  tokenEfficiency: z.number().optional(),
  improvementAreas: z.array(z.string()),
})
export type CritiqueReport = z.infer<typeof CritiqueReport>

export const Improvement = z.object({
  id: z.string(),
  type: z.enum(["weight-adjust", "skill-create", "routing-change", "config-change"]),
  description: z.string(),
  priority: z.enum(["low", "medium", "high"]),
  impact: z.number().min(0).max(1),
})
export type Improvement = z.infer<typeof Improvement>
