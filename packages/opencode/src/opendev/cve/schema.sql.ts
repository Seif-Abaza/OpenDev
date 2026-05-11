/**
 * OpenDev CVE Database Schema (Drizzle ORM)
 *
 * Stores vulnerability intelligence synced from tenable.com/cve,
 * cve.org, and github.com/advisories.
 *
 * Runtime: Bun | ORM: Drizzle (SQLite)
 */

import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core"
import { Timestamps } from "../../storage/schema.sql"

/**
 * CVE entries table — stores vulnerability intelligence with
 * OpenDev-specific enrichment (detection rules, mitigation steps,
 * related agent mappings).
 */
export const CVETable = sqliteTable("cve_entries", {
  /** CVE identifier: CVE-YYYY-NNNNN */
  id: text().primaryKey(),

  /** Publication timestamp (Unix ms) */
  published: integer().notNull(),

  /** Last modification timestamp (Unix ms) */
  modified: integer().notNull(),

  /** English description text */
  description: text().notNull(),

  /** CVSS v3 base score (0-10) */
  cvss_base_score: real(),

  /** CVSS severity: NONE | LOW | MEDIUM | HIGH | CRITICAL */
  cvss_severity: text(),

  /** CVSS vector string */
  cvss_vector: text(),

  /** Affected vendor/products stored as JSON array */
  affected: text({ mode: "json" }),

  /** Reference URLs stored as JSON array */
  references: text({ mode: "json" }),

  // ── OpenDev-specific enrichment ──

  /** YARA/Sigma detection rule snippet */
  opendev_detection_rule: text(),

  /** Mitigation steps as JSON string array */
  opendev_mitigation: text({ mode: "json" }),

  /** Related agent IDs as JSON string array */
  opendev_related_agents: text({ mode: "json" }),

  ...Timestamps,
})

/**
 * Indexes for query performance.
 * Run via `CREATE INDEX IF NOT EXISTS` in migration or init.
 */
export const CVE_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_cve_severity ON cve_entries(cvss_severity)`,
  `CREATE INDEX IF NOT EXISTS idx_cve_modified ON cve_entries(modified DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_cve_published ON cve_entries(published DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_cve_description ON cve_entries(description)`,
]
