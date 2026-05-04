import { Effect, Layer, Context } from "effect"

export namespace JsonToTypes {
  export interface Interface {
    readonly convert: (json: string, name: string) => Effect.Effect<string, Error>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/JsonToTypes") {}

  const typeOf = (value: unknown, name: string, depth: number): string => {
    if (value === null) return "null"
    if (value === undefined) return "undefined"

    const t = typeof value
    if (t === "string") return "string"
    if (t === "number") return Number.isInteger(value) ? "number" : "number"
    if (t === "boolean") return "boolean"

    if (Array.isArray(value)) {
      if (value.length === 0) return `${name}[]`
      const elementTypes = new Set(value.map((v) => typeOf(v, `${name}Item`, depth + 1)))
      const elementType = elementTypes.size === 1 ? [...elementTypes][0] : `(${[...elementTypes].join(" | ")})`
      return `${elementType}[]`
    }

    if (t === "object") {
      return generateInterface(value as Record<string, unknown>, name, depth + 1)
    }

    return "unknown"
  }

  const generateInterface = (obj: Record<string, unknown>, name: string, depth: number): string => {
    if (depth > 10) return "Record<string, unknown>"

    const entries = Object.entries(obj)
    if (entries.length === 0) return "Record<string, unknown>"

    const fields = entries.map(([key, val]) => {
      const fieldType = typeOf(val, `${name}${key.charAt(0).toUpperCase() + key.slice(1)}`, depth)
      const optional = val === null || val === undefined ? "?" : ""
      const sanitizedKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : `"${key}"`
      return `  ${sanitizedKey}${optional}: ${fieldType}`
    })

    return `{\n${fields.join(";\n")};\n}`
  }

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        convert: Effect.fn("JsonToTypes.convert")(function* (json: string, name: string) {
          let parsed: unknown
          try {
            parsed = JSON.parse(json)
          } catch {
            return yield* Effect.fail(new Error("Invalid JSON input"))
          }

          if (typeof parsed !== "object" || parsed === null) {
            return `type ${name} = ${typeOf(parsed, name, 0)}`
          }

          if (Array.isArray(parsed)) {
            const elementType = typeOf(parsed[0], `${name}Item`, 0)
            return `type ${name} = ${elementType}[]`
          }

          const interfaceBody = generateInterface(parsed as Record<string, unknown>, name, 0)
          return `type ${name} = ${interfaceBody}`
        }),
      }),
    ),
  )
}
