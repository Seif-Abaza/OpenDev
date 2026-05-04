import { Effect, Layer, Context } from "effect"
import type { VirtualFile, FileDiff } from "./types"

export namespace VirtualFileSystem {
  export interface Interface {
    readonly readFile: (path: string) => Effect.Effect<string>
    readonly writeFile: (path: string, content: string) => Effect.Effect<void>
    readonly deleteFile: (path: string) => Effect.Effect<void>
    readonly exists: (path: string) => Effect.Effect<boolean>
    readonly readdir: (path: string) => Effect.Effect<string[]>
    readonly diff: () => Effect.Effect<FileDiff[]>
    readonly snapshot: () => Effect.Effect<VirtualFile[]>
    readonly reset: () => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/VirtualFileSystem") {}

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      const files = new Map<string, string>()
      const originals = new Map<string, string>()
      const deleted = new Set<string>()
      const created = new Set<string>()

      return Service.of({
        readFile: Effect.fn("VFS.readFile")(function* (path: string) {
          const content = files.get(path)
          if (content === undefined) return yield* Effect.succeed("")
          return content
        }),

        writeFile: Effect.fn("VFS.writeFile")(function* (path: string, content: string) {
          if (!originals.has(path) && files.has(path)) {
            originals.set(path, files.get(path)!)
          }
          if (!files.has(path)) {
            created.add(path)
          }
          files.set(path, content)
        }),

        deleteFile: Effect.fn("VFS.deleteFile")(function* (path: string) {
          if (files.has(path)) {
            if (!originals.has(path)) {
              originals.set(path, files.get(path)!)
            }
            files.delete(path)
            deleted.add(path)
          }
        }),

        exists: Effect.fn("VFS.exists")(function* (path: string) {
          return files.has(path) && !deleted.has(path)
        }),

        readdir: Effect.fn("VFS.readdir")(function* (path: string) {
          const prefix = path.endsWith("/") ? path : path + "/"
          const entries = new Set<string>()
          for (const filePath of files.keys()) {
            if (filePath.startsWith(prefix)) {
              const rest = filePath.slice(prefix.length)
              const top = rest.split("/")[0]
              if (top) entries.add(top)
            }
          }
          return [...entries]
        }),

        diff: Effect.fn("VFS.diff")(function* () {
          const diffs: FileDiff[] = []

          for (const [path, original] of originals) {
            diffs.push({ path, before: original, after: files.get(path) })
          }

          for (const path of created) {
            if (!originals.has(path)) {
              diffs.push({ path, after: files.get(path) })
            }
          }

          for (const path of deleted) {
            diffs.push({ path, before: originals.get(path) })
          }

          return diffs
        }),

        snapshot: Effect.fn("VFS.snapshot")(function* () {
          return [...files.entries()].map(([path, content]) => ({ path, content }))
        }),

        reset: Effect.fn("VFS.reset")(function* () {
          files.clear()
          originals.clear()
          deleted.clear()
          created.clear()
        }),
      })
    }),
  )
}
