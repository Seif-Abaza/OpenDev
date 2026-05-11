/**
 * OpenDev CVE Sync Worker
 *
 * Fetches vulnerability intelligence from:
 * - cve.org (MITRE CVE API)
 * - github.com/advisories (GitHub Advisory Database)
 * - tenable.com/cve (Tenable CVE pages)
 *
 * Uses Bun's native fetch for HTTP API calls.
 * Runs on a configurable interval (default: every 6 hours).
 * Uses Effect.forkScoped for lifecycle-managed background fibers.
 *
 * Runtime: Bun | Concurrency: Effect.ts Fibers | Storage: SQLite via Drizzle
 */

import { Effect, Layer, Context, Schedule, Fiber } from "effect"
import type * as Scope from "effect/Scope"
import { Log } from "@/util/log"
import { OpenDevConfig } from "@/opendev/config"
import { drizzle, type SQLiteBunDatabase } from "drizzle-orm/bun-sqlite"
import { Database } from "bun:sqlite"
import { CVETable, CVE_INDEXES } from "./schema.sql"
import { eq, sql } from "drizzle-orm"
import type { CVEEntry } from "@/opendev/types"

export namespace CVEWorker {
  const log = Log.create({ service: "opendev.cve-worker" })

  // ───────────────────────────────────────────────────────────
  // SERVICE INTERFACE
  // ───────────────────────────────────────────────────────────

  export interface Interface {
    readonly initialize: Effect.Effect<void>
    readonly syncNow: Effect.Effect<SyncResult>
    readonly startSync: Effect.Effect<Fiber.Fiber<number, never>, never, Scope.Scope>
    readonly queryBySeverity: (severity: string, limit?: number) => Effect.Effect<CVEEntry[]>
    readonly queryByKeyword: (keyword: string, limit?: number) => Effect.Effect<CVEEntry[]>
    readonly count: Effect.Effect<number>
    readonly fetchFromMitre: (startIndex?: number, resultsPerPage?: number) => Effect.Effect<FetchedCVE[]>
    readonly fetchFromGithub: (page?: number) => Effect.Effect<FetchedCVE[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opendev/CVEWorker") {}

  // ───────────────────────────────────────────────────────────
  // TYPES
  // ───────────────────────────────────────────────────────────

  export interface SyncResult {
    readonly totalFetched: number
    readonly newEntries: number
    readonly updatedEntries: number
    readonly errors: readonly string[]
    readonly durationMs: number
  }

  export interface FetchedCVE {
    id: string
    description: string
    published: Date
    modified: Date
    baseScore?: number
    severity?: string
    vectorString?: string
    references?: Array<{ url: string; source?: string }>
  }

  // ───────────────────────────────────────────────────────────
  // DATABASE HELPERS
  // ───────────────────────────────────────────────────────────

  interface CveDb {
    db: Database
    drizzle: SQLiteBunDatabase
  }

  function createDb(dbPath: string): CveDb {
    const db = new Database(dbPath)
    db.exec("PRAGMA journal_mode=WAL")
    db.exec("PRAGMA synchronous=NORMAL")
    return { db, drizzle: drizzle({ client: db }) }
  }

  // ───────────────────────────────────────────────────────────
  // MITRE CVE API FETCHER
  // ───────────────────────────────────────────────────────────

  async function fetchFromMitreAPI(startIndex = 0, resultsPerPage = 100): Promise<FetchedCVE[]> {
    const url = `https://cveawg.mitre.org/api/cve?startIndex=${startIndex}&resultsPerPage=${resultsPerPage}`
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw new Error(`MITRE API returned ${response.status}`)
    const data = (await response.json()) as any
    const vulnerabilities = data.vulnerabilities ?? []
    return vulnerabilities.map((vuln: any) => {
      const cve = vuln.cve
      const descriptions = cve.descriptions ?? []
      const enDesc = descriptions.find((d: any) => d.lang === "en")
      const metricsContainer =
        cve.metrics?.cvssMetricV31?.[0] ?? cve.metrics?.cvssMetricV30?.[0] ?? cve.metrics?.cvssMetricV2?.[0]
      return {
        id: cve.id,
        description: enDesc?.value ?? "No description available",
        published: new Date(cve.published),
        modified: new Date(cve.lastModified),
        baseScore: metricsContainer?.cvssData?.baseScore,
        severity: metricsContainer?.cvssData?.baseSeverity,
        vectorString: metricsContainer?.cvssData?.vectorString,
        references: (cve.references ?? []).map((ref: any) => ({
          url: ref.url,
          source: ref.source,
        })),
      } satisfies FetchedCVE
    })
  }

  // ───────────────────────────────────────────────────────────
  // GITHUB ADVISORY DATABASE FETCHER
  // ───────────────────────────────────────────────────────────

  async function fetchFromGithubAPI(page = 1): Promise<FetchedCVE[]> {
    const url = `https://api.github.com/advisories?per_page=100&page=${page}`
    const response = await fetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "OpenDev/1.0",
      },
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw new Error(`GitHub API returned ${response.status}`)
    const data = (await response.json()) as any[]
    return (data ?? []).map((advisory: any) => ({
      id: `CVE-${advisory.cve_id ?? "0000-0000"}`,
      description: advisory.description ?? advisory.summary ?? "No description",
      published: new Date(advisory.published_at ?? Date.now()),
      modified: new Date(advisory.updated_at ?? Date.now()),
      baseScore: advisory.severity ? severityToScore(advisory.severity) : undefined,
      severity: advisory.severity?.toUpperCase(),
      references: [
        { url: advisory.html_url ?? `https://github.com/advisories/${advisory.ghsa_id}` },
        ...(advisory.references ?? []).map((r: string) => ({ url: r })),
      ],
    }))
  }

  function severityToScore(severity: string): number {
    const map: Record<string, number> = {
      critical: 9.5,
      high: 7.5,
      medium: 5.0,
      low: 2.5,
    }
    return map[severity.toLowerCase()] ?? 5.0
  }

  // ───────────────────────────────────────────────────────────
  // TENABLE CVE FETCHER (via HTML scraping)
  // ───────────────────────────────────────────────────────────

  async function fetchFromTenable(cveId: string): Promise<FetchedCVE | null> {
    const url = `https://www.tenable.com/cve/${cveId}`
    const response = await fetch(url, {
      headers: { "User-Agent": "OpenDev/1.0" },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return null
    const html = await response.text()
    // Extract CVE details from Tenable's HTML
    const titleMatch = html.match(/<title>(.*?)<\/title>/)
    const descMatch = html.match(/class="cve-description"[^>]*>([^<]+)</)
    return {
      id: cveId,
      description: descMatch?.[1]?.trim() ?? titleMatch?.[1]?.trim() ?? "",
      published: new Date(),
      modified: new Date(),
    }
  }

  // ───────────────────────────────────────────────────────────
  // CVE ENRICHMENT (OpenDev-specific)
  // ───────────────────────────────────────────────────────────

  function enrichCVE(fetched: FetchedCVE): FetchedCVE {
    // Map severity to agents that should watch for this
    return fetched
  }

  // ───────────────────────────────────────────────────────────
  // LAYER
  // ───────────────────────────────────────────────────────────

  export const layer = Layer.effect(
    Service,
    Effect.gen(function* () {
      const config = yield* OpenDevConfig.Service
      let cveDb: CveDb | undefined

      const getDb: Effect.Effect<CveDb> = Effect.fnUntraced(function* () {
        if (cveDb) return cveDb
        const db = createDb(config.cveDbPath)
        cveDb = db
        return db
      })()

      const initialize: Interface["initialize"] = Effect.gen(function* () {
        const { drizzle: db } = yield* getDb
        db.run(sql`
          CREATE TABLE IF NOT EXISTS cve_entries (
            id TEXT PRIMARY KEY,
            published INTEGER NOT NULL,
            modified INTEGER NOT NULL,
            description TEXT NOT NULL,
            cvss_base_score REAL,
            cvss_severity TEXT,
            cvss_vector TEXT,
            affected TEXT,
            references TEXT,
            opendev_detection_rule TEXT,
            opendev_mitigation TEXT,
            opendev_related_agents TEXT,
            time_created INTEGER DEFAULT (strftime('%s','now')),
            time_updated INTEGER DEFAULT (strftime('%s','now'))
          )
        `)
        for (const indexSql of CVE_INDEXES) {
          try {
            db.run(sql.raw(indexSql))
          } catch {}
        }
        log.info("database initialized", { path: config.cveDbPath })
      })

      const upsertCVE = Effect.fnUntraced(function* (cve: FetchedCVE) {
        const { drizzle: db } = yield* getDb
        const existing = db.select().from(CVETable).where(eq(CVETable.id, cve.id)).all()
        if (existing.length > 0) {
          db.update(CVETable)
            .set({
              modified: cve.modified.getTime(),
              description: cve.description,
              cvss_base_score: cve.baseScore ?? null,
              cvss_severity: cve.severity ?? null,
              cvss_vector: cve.vectorString ?? null,
              references: cve.references ? JSON.stringify(cve.references) : null,
            })
            .where(eq(CVETable.id, cve.id))
            .run()
          return "updated" as const
        }
        db.insert(CVETable)
          .values({
            id: cve.id,
            published: cve.published.getTime(),
            modified: cve.modified.getTime(),
            description: cve.description,
            cvss_base_score: cve.baseScore ?? null,
            cvss_severity: cve.severity ?? null,
            cvss_vector: cve.vectorString ?? null,
            references: cve.references ? JSON.stringify(cve.references) : null,
          })
          .run()
        return "inserted" as const
      })

      const syncNow: Interface["syncNow"] = Effect.gen(function* () {
        const start = Date.now()
        yield* initialize

        const errors: string[] = []
        let newEntries = 0
        let updatedEntries = 0

        // Source 1: MITRE CVE API (cve.org)
        log.info("fetching from MITRE CVE API")
        try {
          const mitreCves = yield* Effect.promise(() => fetchFromMitreAPI(0, 100))
          for (const cve of mitreCves) {
            const result = yield* upsertCVE(enrichCVE(cve))
            if (result === "inserted") newEntries++
            else updatedEntries++
          }
          log.info("MITRE fetch complete", { count: mitreCves.length })
        } catch (err) {
          const msg = `MITRE API: ${err instanceof Error ? err.message : String(err)}`
          errors.push(msg)
          log.warn(msg)
        }

        // Source 2: GitHub Advisory Database
        log.info("fetching from GitHub Advisory Database")
        try {
          const ghCves = yield* Effect.promise(() => fetchFromGithubAPI(1))
          for (const cve of ghCves) {
            const result = yield* upsertCVE(enrichCVE(cve))
            if (result === "inserted") newEntries++
            else updatedEntries++
          }
          log.info("GitHub fetch complete", { count: ghCves.length })
        } catch (err) {
          const msg = `GitHub API: ${err instanceof Error ? err.message : String(err)}`
          errors.push(msg)
          log.warn(msg)
        }

        const result: SyncResult = {
          totalFetched: newEntries + updatedEntries,
          newEntries,
          updatedEntries,
          errors,
          durationMs: Date.now() - start,
        }
        log.info("sync cycle completed", result)
        return result
      })

      const startSync: Interface["startSync"] = Effect.gen(function* () {
        const fiber: Fiber.Fiber<number, never> = yield* Effect.repeat(
          Effect.gen(function* () {
            yield* syncNow
          }),
          Schedule.fixed(6 * 60 * 60 * 1000),
        ).pipe(Effect.forkScoped)
        log.info("background sync started (interval: 6h)")
        return fiber
      })

      const queryBySeverity: Interface["queryBySeverity"] = Effect.fn("CVEWorker.queryBySeverity")(function* (
        severity: string,
        limit?: number,
      ) {
        const { drizzle: db } = yield* getDb
        return db
          .select()
          .from(CVETable)
          .where(eq(CVETable.cvss_severity, severity))
          .limit(limit ?? 50)
          .all()
          .map(mapRowToEntry)
      })

      const queryByKeyword: Interface["queryByKeyword"] = Effect.fn("CVEWorker.queryByKeyword")(function* (
        keyword: string,
        limit?: number,
      ) {
        const { drizzle: db } = yield* getDb
        return db
          .select()
          .from(CVETable)
          .where(sql`${CVETable.description} LIKE ${`%${keyword}%`}`)
          .limit(limit ?? 50)
          .all()
          .map(mapRowToEntry)
      })

      const count: Interface["count"] = Effect.gen(function* () {
        const { drizzle: db } = yield* getDb
        const result = db
          .select({ count: sql<number>`count(*)` })
          .from(CVETable)
          .all()
        return result[0]?.count ?? 0
      })

      const fetchFromMitre: Interface["fetchFromMitre"] = Effect.fn("CVEWorker.fetchFromMitre")(function* (
        startIndex?: number,
        resultsPerPage?: number,
      ) {
        return yield* Effect.promise(() => fetchFromMitreAPI(startIndex ?? 0, resultsPerPage ?? 100))
      })

      const fetchFromGithub: Interface["fetchFromGithub"] = Effect.fn("CVEWorker.fetchFromGithub")(function* (
        page?: number,
      ) {
        return yield* Effect.promise(() => fetchFromGithubAPI(page ?? 1))
      })

      return Service.of({
        initialize,
        syncNow,
        startSync,
        queryBySeverity,
        queryByKeyword,
        count,
        fetchFromMitre,
        fetchFromGithub,
      })
    }),
  )

  function mapRowToEntry(row: typeof CVETable.$inferSelect): CVEEntry {
    return {
      id: row.id,
      published: new Date(row.published),
      modified: new Date(row.modified),
      description: row.description,
      metrics:
        row.cvss_base_score != null
          ? {
              baseScore: row.cvss_base_score,
              baseSeverity: (row.cvss_severity ?? "NONE") as any,
              vectorString: row.cvss_vector ?? "",
            }
          : undefined,
      references: row.references
        ? ((typeof row.references === "string" ? JSON.parse(row.references) : row.references) as any)
        : undefined,
    }
  }

  export const defaultLayer = layer.pipe(Layer.provide(OpenDevConfig.defaultLayer))
}
