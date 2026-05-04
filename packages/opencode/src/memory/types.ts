import z from "zod"

export const MemoryEntry = z.object({
  id: z.string(),
  input_hash: z.string(),
  route: z.string(),
  complexity: z.number(),
  capabilities: z.array(z.string()),
  success: z.number().min(0).max(1),
  latency: z.number().optional(),
  token_cost: z.number().optional(),
  model: z.string().optional(),
  embedding: z.array(z.number()).optional(),
  time_created: z.number(),
})
export type MemoryEntry = z.infer<typeof MemoryEntry>

export const MemoryStats = z.object({
  total: z.number(),
  byRoute: z.record(z.string(), z.number()),
  avgLatency: z.number().optional(),
  avgCost: z.number().optional(),
  successRate: z.number(),
})
export type MemoryStats = z.infer<typeof MemoryStats>

export const PruningConfig = z.object({
  maxEntries: z.number().default(10000),
  pruneInterval: z.number().default(100),
})
export type PruningConfig = z.infer<typeof PruningConfig>
