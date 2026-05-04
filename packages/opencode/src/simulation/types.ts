import z from "zod"

export const SimulationResult = z.object({
  success: z.boolean(),
  output: z.string(),
  diffs: z.array(
    z.object({
      path: z.string(),
      before: z.string().optional(),
      after: z.string().optional(),
    }),
  ),
  duration: z.number(),
})
export type SimulationResult = z.infer<typeof SimulationResult>

export interface VirtualFile {
  path: string
  content: string
}

export interface FileDiff {
  path: string
  before?: string
  after?: string
}
