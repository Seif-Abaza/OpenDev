/**
 * OpenDev Memfs Sandbox Service
 *
 * Holds all generated code in a virtual filesystem. Code is ONLY committed
 * to real disk via Sandbox.Unlock triggered by a SECURITY_PASSED signal
 * from Nemotron 3 Super Free.
 *
 * Uses an in-memory Map-based VFS (no external memfs dependency needed).
 * Can be swapped for a real memfs implementation later.
 *
 * Runtime: Bun | Concurrency: Effect.ts | Isolation: In-Memory VFS
 */

import { Effect, Layer, Context, Schema } from "effect"
import { Log } from "@/util/log"
import { AppFileSystem } from "@/filesystem"
import { OpenDevConfig } from "@/opendev/config"
import type { SecurityAuditResult } from "@/opendev/types"
import { SecurityAuditStatus, SandboxError } from "@/opendev/types"
import crypto from "crypto"

export namespace Sandbox {
  const log = Log.create({ service: "opendev.sandbox" })

  // ───────────────────────────────────────────────────────────
  // VIRTUAL FILESYSTEM STATE
  // ───────────────────────────────────────────────────────────

  interface VFSEntry {
    content: string
    created: number
    hash: string
    gate: "PENDING" | "PASSED" | "FAILED"
  }

  // In-memory VFS: shared mutable state behind Effect synchronization
  const vfs = new Map<string, VFSEntry>()

  // ───────────────────────────────────────────────────────────
  // SERVICE INTERFACE
  // ───────────────────────────────────────────────────────────

  export interface Interface {
    /**
     * Write code to the sandbox VFS. Returns the virtual path.
     * Content is held in-memory only — no disk I/O.
     */
    readonly write: (virtualPath: string, content: string) => Effect.Effect<string, SandboxError>

    /**
     * Read code from the sandbox VFS.
     */
    readonly read: (virtualPath: string) => Effect.Effect<string, SandboxError>

    /**
     * Commit sandboxed code to real disk ONLY after SECURITY_PASSED signal.
     * Defense-in-depth: double-checks audit result before unlock.
     */
    readonly commitIfSecure: (
      virtualPath: string,
      auditResult: SecurityAuditResult,
      targetRealPath: string,
    ) => Effect.Effect<void, SandboxError>

    /**
     * Wipe sandboxed content without committing (audit failed or user abort).
     */
    readonly discard: (virtualPath: string) => Effect.Effect<void, SandboxError>

    /**
     * Check the security gate status of a sandboxed entry.
     */
    readonly gateStatus: (virtualPath: string) => Effect.Effect<"PENDING" | "PASSED" | "FAILED" | "NOT_FOUND">

    /**
     * List all entries currently in the sandbox.
     */
    readonly list: () => Effect.Effect<readonly string[]>

    /**
     * Clean up all entries that have been committed or expired.
     */
    readonly cleanup: (maxAgeMs?: number) => Effect.Effect<number>
  }

  export class Service extends Context.Service<Service, Interface>()("@opendev/Sandbox") {}

  // ───────────────────────────────────────────────────────────
  // INTERNAL HELPERS
  // ───────────────────────────────────────────────────────────

  const hashContent = (content: string): string => crypto.createHash("sha256").update(content).digest("hex")

  // ───────────────────────────────────────────────────────────
  // LAYER
  // ───────────────────────────────────────────────────────────

  export const layer: Layer.Layer<Service, never, OpenDevConfig.Service | AppFileSystem.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const config = yield* OpenDevConfig.Service
      const fs = yield* AppFileSystem.Service

      const write: Interface["write"] = Effect.fn("Sandbox.write")(function* (virtualPath: string, content: string) {
        const hash = hashContent(content)
        vfs.set(virtualPath, {
          content,
          created: Date.now(),
          hash,
          gate: "PENDING",
        })
        log.debug("sandbox write", { virtualPath, hash: hash.slice(0, 12) })
        return virtualPath
      })

      const read: Interface["read"] = Effect.fn("Sandbox.read")(function* (virtualPath: string) {
        const entry = vfs.get(virtualPath)
        if (!entry) {
          return yield* Effect.fail(new SandboxError(`Entry not found: ${virtualPath}`, "VFS_CORRUPT"))
        }
        return entry.content
      })

      const commitIfSecure: Interface["commitIfSecure"] = Effect.fn("Sandbox.commitIfSecure")(function* (
        virtualPath: string,
        auditResult: SecurityAuditResult,
        targetRealPath: string,
      ) {
        const entry = vfs.get(virtualPath)
        if (!entry) {
          return yield* Effect.fail(new SandboxError(`No sandbox entry for ${virtualPath}`, "VFS_CORRUPT"))
        }

        // ⚠️ INTEGRITY CHECK: verify content hasn't been tampered with
        const currentHash = hashContent(entry.content)
        if (currentHash !== entry.hash) {
          return yield* Effect.fail(
            new SandboxError(
              `Content hash mismatch for ${virtualPath}: expected ${entry.hash}, got ${currentHash}`,
              "INTEGRITY_MISMATCH",
            ),
          )
        }

        // 🚫 GATE CHECK: only SECURITY_PASSED allows unlock
        if (auditResult.status !== SecurityAuditStatus.PASSED) {
          return yield* Effect.fail(
            new SandboxError(
              `Security gate not passed for ${virtualPath}: status=${auditResult.status}`,
              "UNAUTHORIZED_UNLOCK",
            ),
          )
        }

        // ✅ Validate target path is within allowed projects directory
        const validatedPath = yield* config
          .validatePath(targetRealPath)
          .pipe(Effect.catch((err) => Effect.fail(new SandboxError(err.message, "UNAUTHORIZED_UNLOCK"))))

        // Write to real disk
        yield* fs
          .writeWithDirs(validatedPath, entry.content)
          .pipe(
            Effect.catch((err) =>
              Effect.fail(new SandboxError(`Failed to write to disk: ${err.message}`, "VFS_CORRUPT")),
            ),
          )

        // Update VFS state
        vfs.set(virtualPath, { ...entry, gate: "PASSED" })
        log.info("sandbox committed", { virtualPath, target: validatedPath })
      })

      const discard: Interface["discard"] = Effect.fn("Sandbox.discard")(function* (virtualPath: string) {
        const entry = vfs.get(virtualPath)
        if (!entry) {
          log.warn("discard on non-existent entry", { virtualPath })
          return
        }
        vfs.set(virtualPath, { ...entry, gate: "FAILED" })
        vfs.delete(virtualPath)
        log.info("sandbox discarded", { virtualPath })
      })

      const gateStatus: Interface["gateStatus"] = Effect.fn("Sandbox.gateStatus")(function* (virtualPath: string) {
        const entry = vfs.get(virtualPath)
        if (!entry) return "NOT_FOUND" as const
        return entry.gate
      })

      const list: Interface["list"] = Effect.fn("Sandbox.list")(function* () {
        return Array.from(vfs.keys())
      })

      const cleanup: Interface["cleanup"] = Effect.fn("Sandbox.cleanup")(function* (maxAgeMs?: number) {
        const cutoff = Date.now() - (maxAgeMs ?? 24 * 60 * 60 * 1000)
        let count = 0
        for (const [key, entry] of vfs) {
          if (entry.gate === "PASSED" || entry.created < cutoff) {
            vfs.delete(key)
            count++
          }
        }
        if (count > 0) log.info("sandbox cleanup", { removed: count })
        return count
      })

      return Service.of({
        write,
        read,
        commitIfSecure,
        discard,
        gateStatus,
        list,
        cleanup,
      })
    }),
  )

  export const defaultLayer = layer.pipe(
    Layer.provide(OpenDevConfig.defaultLayer),
    Layer.provide(AppFileSystem.defaultLayer),
  )
}
