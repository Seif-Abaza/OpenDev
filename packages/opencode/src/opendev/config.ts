/**
 * OpenDev Configuration Service
 *
 * Strictly enforces ~/.config/opendev/ isolation. Provides typed access
 * to OpenDev-specific configuration files, themes, and project settings.
 * Never accesses ~/.config/opencode/ paths.
 *
 * Runtime: Bun | Concurrency: Effect.ts | Isolation: Memfs
 */

import { Effect, Layer, Context, Schema } from "effect"
import { Log } from "@/util/log"
import { AppFileSystem } from "@/filesystem"
import { Global } from "@/global"
import path from "path"
import z from "zod"

export namespace OpenDevConfig {
  const log = Log.create({ service: "opendev.config" })

  // ───────────────────────────────────────────────────────────
  // SCHEMAS
  // ───────────────────────────────────────────────────────────

  export const OpenDevSettings = z.object({
    /** Model endpoints for each agent in the registry */
    models: z
      .record(
        z.string(),
        z.object({
          provider: z.string(),
          model: z.string(),
          apiKey: z.string().optional(),
        }),
      )
      .optional(),

    /** Theme to load on startup */
    theme: z.string().optional(),

    /** CVE sync interval in hours (default: 6) */
    cveSyncIntervalHours: z.number().int().min(1).max(168).optional(),

    /** Proof-of-Work generation for security research tasks */
    requirePoW: z.boolean().optional(),

    /** MCP tool timeout in milliseconds (default: 5000) */
    mcpTimeoutMs: z.number().int().min(1000).max(60000).optional(),

    /** Sandbox retention period in hours (default: 24) */
    sandboxRetentionHours: z.number().int().min(1).max(720).optional(),
  })
  export type OpenDevSettings = z.infer<typeof OpenDevSettings>

  export const DEFAULT_SETTINGS: OpenDevSettings = {
    cveSyncIntervalHours: 6,
    requirePoW: false,
    mcpTimeoutMs: 5000,
    sandboxRetentionHours: 24,
  }

  // ───────────────────────────────────────────────────────────
  // SERVICE INTERFACE
  // ───────────────────────────────────────────────────────────

  export interface Interface {
    /** Absolute path to the OpenDev config directory (always under ~/.config/opendev/) */
    readonly configDir: string
    /** Absolute path to the OpenDev themes directory */
    readonly themesDir: string
    /** Absolute path to the OpenDev projects output directory */
    readonly projectsDir: string
    /** Absolute path to the OpenDev CVE database */
    readonly cveDbPath: string

    /** Load and validate OpenDev settings */
    readonly load: () => Effect.Effect<OpenDevSettings, ConfigError>

    /** Save OpenDev settings */
    readonly save: (settings: OpenDevSettings) => Effect.Effect<void, ConfigError>

    /** Validate that a path is within the allowed config directory */
    readonly validatePath: (candidate: string) => Effect.Effect<string, ConfigError>
  }

  export class Service extends Context.Service<Service, Interface>()("@opendev/Config") {}

  // ───────────────────────────────────────────────────────────
  // ERROR TYPES
  // ───────────────────────────────────────────────────────────

  export class ConfigError {
    readonly _tag = "OpenDevConfigError"
    constructor(
      readonly message: string,
      readonly path?: string,
    ) {}
  }

  // ───────────────────────────────────────────────────────────
  // LAYER
  // ───────────────────────────────────────────────────────────

  export const layer: Layer.Layer<Service, ConfigError, AppFileSystem.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const fs = yield* AppFileSystem.Service

      // Strictly compute paths under ~/.config/opendev/ — never config/opencode/
      const configDir = Global.Path.config // Already resolves to ~/.config/opendev/
      const themesDir = path.join(configDir, "themes")
      const projectsDir = path.join(configDir, "projects")
      const cveDbPath = path.join(configDir, "cve", "cve.db")

      // Ensure all directories exist on construction
      yield* Effect.forEach([configDir, themesDir, projectsDir, path.dirname(cveDbPath)], (dir) =>
        fs
          .ensureDir(dir)
          .pipe(
            Effect.catch((err) =>
              Effect.fail(new ConfigError(`Failed to create directory ${dir}: ${err.message}`, dir)),
            ),
          ),
      )

      const settingsPath = path.join(configDir, "settings.json")

      const load: Interface["load"] = Effect.fn("OpenDevConfig.load")(function* () {
        const exists = yield* fs.existsSafe(settingsPath)
        if (!exists) return DEFAULT_SETTINGS

        const raw = yield* fs.readJson(settingsPath).pipe(Effect.catch(() => Effect.succeed({})))

        const result = OpenDevSettings.safeParse(raw)
        if (!result.success) {
          log.warn("invalid settings.json, using defaults", { issues: result.error.issues })
          return DEFAULT_SETTINGS
        }

        return { ...DEFAULT_SETTINGS, ...result.data }
      })

      const save: Interface["save"] = Effect.fn("OpenDevConfig.save")(function* (settings: OpenDevSettings) {
        yield* fs
          .writeJson(settingsPath, settings)
          .pipe(Effect.mapError((err) => new ConfigError(`Failed to write settings: ${err.message}`, settingsPath)))
        log.info("settings saved", { path: settingsPath })
      })

      const validatePath: Interface["validatePath"] = Effect.fn("OpenDevConfig.validatePath")(function* (
        candidate: string,
      ) {
        const resolved = path.resolve(candidate)
        if (!resolved.startsWith(configDir)) {
          return yield* Effect.fail(
            new ConfigError(`Path "${resolved}" is outside allowed config directory "${configDir}"`, candidate),
          )
        }
        return resolved
      })

      return Service.of({
        configDir,
        themesDir,
        projectsDir,
        cveDbPath,
        load,
        save,
        validatePath,
      })
    }),
  )

  export const defaultLayer = layer.pipe(Layer.provide(AppFileSystem.defaultLayer))
}
