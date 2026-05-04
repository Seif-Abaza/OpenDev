import { Effect } from "effect"
import z from "zod"

export const PipelineConfig = z.object({
  concurrency: z.number().min(1).max(100).default(5),
  timeout: z.number().min(0).default(30000),
})
export type PipelineConfig = z.infer<typeof PipelineConfig>

export interface PipelineStep<I = any, O = any> {
  readonly name: string
  readonly execute: (input: I) => Effect.Effect<O>
}

export type TaskExit<T> =
  | { readonly kind: "success"; readonly value: T }
  | { readonly kind: "error"; readonly error: unknown }
  | { readonly kind: "timeout" }
