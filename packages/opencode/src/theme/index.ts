import { Effect, Layer, Context } from "effect"
import { Log } from "@/util/log"
import { AppFileSystem } from "@/filesystem"
import { Global } from "@/global"
import path from "path"
import z from "zod"

export namespace Theme {
  const log = Log.create({ service: "theme" })

  export const ThemeColors = z
    .object({
      primary: z.string().optional(),
      secondary: z.string().optional(),
      background: z.string().optional(),
      foreground: z.string().optional(),
      accent: z.string().optional(),
      error: z.string().optional(),
      success: z.string().optional(),
      warning: z.string().optional(),
      info: z.string().optional(),
      border: z.string().optional(),
      surface: z.string().optional(),
      muted: z.string().optional(),
    })
    .optional()
  export type ThemeColors = z.infer<typeof ThemeColors>

  export const ThemeDefinition = z.object({
    name: z.string(),
    description: z.string().optional(),
    colors: ThemeColors,
    styles: z.record(z.string(), z.any()).optional(),
  })
  export type ThemeDefinition = z.infer<typeof ThemeDefinition>

  const DEFAULT_THEME: ThemeDefinition = {
    name: "default",
    description: "Default OpenDev theme",
    colors: {
      primary: "#00aaff",
      secondary: "#66ccff",
      background: "#1a1a2e",
      foreground: "#e0e0e0",
      accent: "#ff6b6b",
      error: "#ff4444",
      success: "#44ff44",
      warning: "#ffaa00",
      info: "#4488ff",
      border: "#2a2a4e",
      surface: "#16213e",
      muted: "#888888",
    },
  }

  export interface Interface {
    readonly current: () => Effect.Effect<ThemeDefinition>
    readonly list: () => Effect.Effect<string[]>
    readonly apply: (name: string) => Effect.Effect<void>
    readonly load: (name: string) => Effect.Effect<ThemeDefinition | undefined>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/Theme") {}

  export const layer: Layer.Layer<Service, never, AppFileSystem.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const fs = yield* AppFileSystem.Service
      let activeTheme: ThemeDefinition = DEFAULT_THEME

      const themesDir = path.join(Global.Path.config, "themes")

      const list: Interface["list"] = () =>
        Effect.gen(function* () {
          yield* fs.ensureDir(themesDir).pipe(Effect.catch(() => Effect.void))
          const entries = yield* fs.readDirectoryEntries(themesDir).pipe(Effect.catch(() => Effect.succeed([])))
          return entries
            .filter((e) => e.type === "file" && e.name.endsWith(".json"))
            .map((e) => e.name.replace(/\.json$/, ""))
        })

      const load: Interface["load"] = (name: string) =>
        Effect.gen(function* () {
          yield* fs.ensureDir(themesDir).pipe(Effect.catch(() => Effect.void))
          const themePath = path.join(themesDir, `${name}.json`)
          const exists = yield* fs.existsSafe(themePath)
          if (!exists) return undefined

          const content = yield* fs.readJson(themePath).pipe(Effect.catch(() => Effect.succeed(undefined)))
          if (!content) return undefined

          const result = ThemeDefinition.safeParse(content)
          if (!result.success) {
            log.warn("invalid theme file", { name })
            return undefined
          }
          return result.data
        })

      const apply: Interface["apply"] = (name: string) =>
        Effect.gen(function* () {
          const theme = yield* load(name)
          if (!theme) {
            log.warn("theme not found, using default", { name })
            activeTheme = DEFAULT_THEME
            return
          }
          activeTheme = theme
          log.info("theme applied", { name })
        })

      const current: Interface["current"] = () => Effect.sync(() => activeTheme)

      return Service.of({ current, list, apply, load })
    }),
  )

  export const defaultLayer = layer.pipe(Layer.provide(AppFileSystem.defaultLayer))
}
