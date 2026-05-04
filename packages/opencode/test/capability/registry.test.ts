import { expect, test } from "bun:test"
import { Effect } from "effect"
import { CapabilityRegistry } from "../../src/capability/registry"
import type { Capability, CapabilityID } from "../../src/capability/types"

test("CapabilityRegistry registers and retrieves capabilities", async () => {
  const map = new Map<CapabilityID, Capability>()
  const registry = CapabilityRegistry.Service.of({
    register: (cap) =>
      Effect.sync(() => {
        map.set(cap.id, cap)
      }),
    get: (id) => Effect.sync(() => map.get(id)),
    all: () => Effect.sync(() => Array.from(map.values())),
    forRoute: (kind) =>
      Effect.sync(() => Array.from(map.values()).filter((c) => c.routeKinds.includes(kind))),
    remove: (id) =>
      Effect.sync(() => {
        map.delete(id)
      }),
  })

  await Effect.runPromise(
    Effect.gen(function* () {
      const cap: Capability = {
        id: "test-cap" as CapabilityID,
        name: "test",
        description: "a test capability",
        routeKinds: ["code"],
        deps: [],
        init: Effect.succeed("test-instance"),
        state: "ready",
      }
      yield* registry.register(cap)
      const result = yield* registry.get("test-cap" as CapabilityID)
      expect(result).toBeDefined()
      expect(result!.name).toBe("test")
    }),
  )
})

test("CapabilityRegistry.all returns all capabilities", async () => {
  const map = new Map<CapabilityID, Capability>()
  const registry = CapabilityRegistry.Service.of({
    register: (cap) =>
      Effect.sync(() => {
        map.set(cap.id, cap)
      }),
    get: (id) => Effect.sync(() => map.get(id)),
    all: () => Effect.sync(() => Array.from(map.values())),
    forRoute: (kind) =>
      Effect.sync(() => Array.from(map.values()).filter((c) => c.routeKinds.includes(kind))),
    remove: (id) =>
      Effect.sync(() => {
        map.delete(id)
      }),
  })

  await Effect.runPromise(
    Effect.gen(function* () {
      yield* registry.register({
        id: "cap-a" as CapabilityID,
        name: "A",
        description: "first",
        routeKinds: ["code"],
        deps: [],
        init: Effect.succeed("a"),
        state: "ready",
      })
      yield* registry.register({
        id: "cap-b" as CapabilityID,
        name: "B",
        description: "second",
        routeKinds: ["security"],
        deps: [],
        init: Effect.succeed("b"),
        state: "ready",
      })

      const all = yield* registry.all()
      expect(all.length).toBe(2)
    }),
  )
})

test("CapabilityRegistry.forRoute filters by route kind", async () => {
  const map = new Map<CapabilityID, Capability>()
  const registry = CapabilityRegistry.Service.of({
    register: (cap) =>
      Effect.sync(() => {
        map.set(cap.id, cap)
      }),
    get: (id) => Effect.sync(() => map.get(id)),
    all: () => Effect.sync(() => Array.from(map.values())),
    forRoute: (kind) =>
      Effect.sync(() => Array.from(map.values()).filter((c) => c.routeKinds.includes(kind))),
    remove: (id) =>
      Effect.sync(() => {
        map.delete(id)
      }),
  })

  await Effect.runPromise(
    Effect.gen(function* () {
      yield* registry.register({
        id: "code-cap" as CapabilityID,
        name: "CodeCap",
        description: "a code capability",
        routeKinds: ["code"],
        deps: [],
        init: Effect.succeed("c"),
        state: "ready",
      })
      yield* registry.register({
        id: "sec-cap" as CapabilityID,
        name: "SecCap",
        description: "a security capability",
        routeKinds: ["security"],
        deps: [],
        init: Effect.succeed("s"),
        state: "ready",
      })

      const codeCaps = yield* registry.forRoute("code")
      expect(codeCaps.length).toBe(1)
      expect(codeCaps[0].name).toBe("CodeCap")

      const secCaps = yield* registry.forRoute("security")
      expect(secCaps.length).toBe(1)
      expect(secCaps[0].name).toBe("SecCap")
    }),
  )
})

test("CapabilityRegistry.remove deletes a capability", async () => {
  const map = new Map<CapabilityID, Capability>()
  const registry = CapabilityRegistry.Service.of({
    register: (cap) =>
      Effect.sync(() => {
        map.set(cap.id, cap)
      }),
    get: (id) => Effect.sync(() => map.get(id)),
    all: () => Effect.sync(() => Array.from(map.values())),
    forRoute: (kind) =>
      Effect.sync(() => Array.from(map.values()).filter((c) => c.routeKinds.includes(kind))),
    remove: (id) =>
      Effect.sync(() => {
        map.delete(id)
      }),
  })

  await Effect.runPromise(
    Effect.gen(function* () {
      yield* registry.register({
        id: "to-remove" as CapabilityID,
        name: "remove-me",
        description: "will be removed",
        routeKinds: ["analysis"],
        deps: [],
        init: Effect.succeed("x"),
        state: "ready",
      })
      expect(yield* registry.get("to-remove" as CapabilityID)).toBeDefined()

      yield* registry.remove("to-remove" as CapabilityID)
      expect(yield* registry.get("to-remove" as CapabilityID)).toBeUndefined()
    }),
  )
})
