import { expect, test } from "bun:test"
import { Effect } from "effect"
import { VirtualFileSystem } from "../../src/simulation/vfs"

test("VFS writes and reads files", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service
      yield* vfs.writeFile("/test.txt", "hello world")
      const content = yield* vfs.readFile("/test.txt")
      expect(content).toBe("hello world")
    }).pipe(Effect.provide(VirtualFileSystem.layer)),
  )
})

test("VFS returns empty string for missing files", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service
      const content = yield* vfs.readFile("/missing.txt")
      expect(content).toBe("")
    }).pipe(Effect.provide(VirtualFileSystem.layer)),
  )
})

test("VFS tracks diffs", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service
      yield* vfs.writeFile("/test.txt", "v1")
      yield* vfs.writeFile("/test.txt", "v2")
      const diffs = yield* vfs.diff()
      expect(diffs.length).toBe(1)
      expect(diffs[0].path).toBe("/test.txt")
      expect(diffs[0].before).toBe("v1")
      expect(diffs[0].after).toBe("v2")
    }).pipe(Effect.provide(VirtualFileSystem.layer)),
  )
})

test("VFS tracks created files", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service
      yield* vfs.writeFile("/new.txt", "content")
      const diffs = yield* vfs.diff()
      expect(diffs.some((d) => d.path === "/new.txt")).toBe(true)
    }).pipe(Effect.provide(VirtualFileSystem.layer)),
  )
})

test("VFS reset clears all state", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service
      yield* vfs.writeFile("/test.txt", "content")
      yield* vfs.reset()
      const exists = yield* vfs.exists("/test.txt")
      expect(exists).toBe(false)
    }).pipe(Effect.provide(VirtualFileSystem.layer)),
  )
})

test("VFS snapshot captures all files", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const vfs = yield* VirtualFileSystem.Service
      yield* vfs.writeFile("/a.txt", "a")
      yield* vfs.writeFile("/b.txt", "b")
      const snap = yield* vfs.snapshot()
      expect(snap.length).toBe(2)
    }).pipe(Effect.provide(VirtualFileSystem.layer)),
  )
})
