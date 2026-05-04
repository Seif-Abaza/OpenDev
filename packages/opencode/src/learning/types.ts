import z from "zod"
import type { RoutingWeights } from "@/router/types"

export const RewardEvent = z.object({
  success: z.boolean(),
  latency: z.number(),
  tokenCost: z.number(),
  route: z.string(),
  timestamp: z.number(),
})
export type RewardEvent = z.infer<typeof RewardEvent>

export const WeightState = z.object({
  weights: z.record(z.string(), z.number()),
  version: z.number(),
  updatedAt: z.number(),
})
export type WeightState = z.infer<typeof WeightState>
