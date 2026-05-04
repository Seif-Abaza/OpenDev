import z from "zod"

export const RouteKind = z.enum(["code", "analysis", "security", "api", "simulation"])
export type RouteKind = z.infer<typeof RouteKind>

export const ComplexityScore = z.number().min(0).max(1)
export type ComplexityScore = z.infer<typeof ComplexityScore>

export const RouteDecision = z.object({
  kind: RouteKind,
  score: ComplexityScore,
  capabilities: z.array(z.string()),
  confidence: ComplexityScore,
})
export type RouteDecision = z.infer<typeof RouteDecision>

export const RoutingWeights = z.object({
  rule: z.number().min(0).max(1).default(0.5),
  memory: z.number().min(0).max(0.6).default(0.3),
  semantic: z.number().min(0).max(1).default(0.2),
})
export type RoutingWeights = z.infer<typeof RoutingWeights>
