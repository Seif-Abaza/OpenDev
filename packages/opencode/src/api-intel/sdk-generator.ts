import { Effect, Layer, Context } from "effect"
import type { OpenApiSpec } from "./types"

export namespace SdkGenerator {
  export interface Interface {
    readonly generate: (spec: OpenApiSpec, className: string) => Effect.Effect<string>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/SdkGenerator") {}

  const methodToFetch = (method: string, path: string, className: string): string => {
    const funcName = `${method.toLowerCase()}${path
      .split("/")
      .filter(Boolean)
      .map((s) => s.replace(/[{}]/g, "").replace(/-/g, " ").replace(/(?:^|\s)(\w)/g, (_, c) => c.toUpperCase()))
      .join("")}`

    const paramNames = (path.match(/\{(\w+)\}/g) ?? []).map((p) => p.slice(1, -1))

    const params = paramNames.length > 0 ? `{ ${paramNames.map((p) => `${p}: string`).join(", ")} }: { ${paramNames.map((p) => `${p}: string`).join("; ")} }` : ""

    const urlPath = path.replace(/\{(\w+)\}/g, "${params.$1}")

    return `
  async ${funcName}(${params}): Promise<Response> {
    const url = \`\${this.baseUrl}${urlPath}\`
    return fetch(url, { method: "${method.toUpperCase()}" })
  }`
  }

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        generate: Effect.fn("SdkGenerator.generate")(function* (spec: OpenApiSpec, className: string) {
          const methods: string[] = []

          for (const [path, pathItem] of Object.entries(spec.paths)) {
            for (const [method] of Object.entries(pathItem)) {
              methods.push(methodToFetch(method, path, className))
            }
          }

          return `class ${className} {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

${methods.join("\n")}
}

export { ${className} }
`
        }),
      }),
    ),
  )
}
