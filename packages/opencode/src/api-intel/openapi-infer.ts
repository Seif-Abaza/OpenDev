import { Effect, Layer, Context } from "effect"
import type { OpenApiSpec } from "./types"

export namespace OpenApiInfer {
  export interface Interface {
    readonly infer: (endpoints: { method: string; path: string; response?: any }[]) => Effect.Effect<OpenApiSpec>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/OpenApiInfer") {}

  const inferSchema = (value: unknown): any => {
    if (value === null) return { type: "null" }
    const t = typeof value
    if (t === "string") return { type: "string" }
    if (t === "number") return { type: "number" }
    if (t === "boolean") return { type: "boolean" }
    if (Array.isArray(value)) {
      const items = value.length > 0 ? inferSchema(value[0]) : { type: "unknown" }
      return { type: "array", items }
    }
    if (t === "object") {
      const properties: Record<string, any> = {}
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        properties[key] = inferSchema(val)
      }
      return { type: "object", properties }
    }
    return {}
  }

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        infer: Effect.fn("OpenApiInfer.infer")(function* (endpoints) {
          const paths: OpenApiSpec["paths"] = {}

          for (const ep of endpoints) {
            const method = ep.method.toLowerCase()
            if (!paths[ep.path]) paths[ep.path] = {}

            const responseSchema = ep.response ? inferSchema(ep.response) : undefined

            ;(paths[ep.path] as any)[method] = {
              summary: `${ep.method} ${ep.path}`,
              responses: {
                "200": {
                  description: "Successful response",
                  content: responseSchema
                    ? { "application/json": { schema: responseSchema } }
                    : undefined,
                },
              },
            }
          }

          return {
            openapi: "3.0.0",
            info: {
              title: "Inferred API",
              version: "1.0.0",
            },
            paths,
          } as OpenApiSpec
        }),
      }),
    ),
  )
}
