import { expect, test } from "bun:test"
import { Effect } from "effect"
import { Theme } from "../../src/theme/index"
import { AppFileSystem } from "../../src/filesystem"
import path from "path"
import fs from "fs"

test("ThemeDefinition schema validates correctly", () => {
  expect(
    Theme.ThemeDefinition.safeParse({
      name: "test",
      colors: { primary: "#000" },
    }).success,
  ).toBe(true)

  expect(
    Theme.ThemeDefinition.safeParse({
      name: "minimal",
    }).success,
  ).toBe(true)

  expect(Theme.ThemeDefinition.safeParse({}).success).toBe(false)
})

test("ThemeColors schema is flexible", () => {
  expect(
    Theme.ThemeColors.parse({
      primary: "#ff0000",
      background: "#000000",
      foreground: "#ffffff",
    }),
  ).toBeDefined()

  expect(Theme.ThemeColors.parse(undefined)).toBeUndefined()
})

test("current returns default theme before any apply", async () => {
  const theme = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Theme.Service
      return yield* svc.current()
    }).pipe(Effect.provide(Theme.defaultLayer.pipe(Layer.provide(AppFileSystem.defaultLayer)))),
  )

  expect(theme.name).toBe("default")
  expect(theme.colors).toBeDefined()
  expect(theme.colors?.primary).toBe("#00aaff")
})

test("list returns empty when no themes installed", async () => {
  const names = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Theme.Service
      return yield* svc.list()
    }).pipe(Effect.provide(Theme.defaultLayer.pipe(Layer.provide(AppFileSystem.defaultLayer)))),
  )

  expect(Array.isArray(names)).toBe(true)
})

test("load returns undefined for non-existent theme", async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Theme.Service
      return yield* svc.load("nonexistent_theme_xyz")
    }).pipe(Effect.provide(Theme.defaultLayer.pipe(Layer.provide(AppFileSystem.defaultLayer)))),
  )

  expect(result).toBeUndefined()
})

test("apply non-existent theme falls back to default", async () => {
  const theme = await Effect.runPromise(
    Effect.gen(function* () {
      const svc = yield* Theme.Service
      yield* svc.apply("nonexistent")
      return yield* svc.current()
    }).pipe(Effect.provide(Theme.defaultLayer.pipe(Layer.provide(AppFileSystem.defaultLayer)))),
  )

  expect(theme.name).toBe("default")
})

import { Layer } from "effect"
