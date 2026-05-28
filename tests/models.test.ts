import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test"
import { EventEmitter } from "node:events"

// Mock process.argv for testing useFree
const originalArgv = process.argv

function createMockChild() {
  const emitter = new EventEmitter() as any
  const stdout = new EventEmitter() as any
  const stderr = new EventEmitter() as any
  stdout.readable = true
  stderr.readable = true
  emitter.stdout = stdout
  emitter.stderr = stderr
  return emitter
}

function emitSuccess(mockChild: any, stdout = "", stderr = "") {
  mockChild.stdout?.emit("data", Buffer.from(stdout))
  mockChild.stderr?.emit("data", Buffer.from(stderr))
  mockChild.emit("close", 0)
}

function emitError(mockChild: any, err: Error) {
  mockChild.emit("error", err)
}

// Mock spawn before importing modules that use it
const mockSpawn = mock()
mock.module("node:child_process", () => ({
  spawn: mockSpawn,
}))

beforeEach(() => {
  mockSpawn.mockReset()
  mockSpawn.mockReturnValue(createMockChild())
  // Reset argv to original state
  process.argv = [...originalArgv]
})

afterEach(() => {
  // Restore original argv
  process.argv = [...originalArgv]
})

describe("models/index.ts", () => {
  describe("getModelProvider", () => {
    it("should return provider with isFree=true when name is in FREE_PROVIDERS", async () => {
      // Reset argv to ensure useFree() returns false for this test
      process.argv = [...originalArgv]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider("DeepSeek")

      expect(provider).toEqual({ name: "DeepSeek", isFree: true })
    })

    it("should return provider with isFree=false when name is in PAID_PROVIDERS", async () => {
      // Reset argv to ensure useFree() returns false for this test
      process.argv = [...originalArgv]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider("OpenAI")

      expect(provider).toEqual({ name: "OpenAI", isFree: false })
    })

    it("should return provider with isFree=true when name is OpenRouter (in both lists)", async () => {
      // Reset argv to ensure useFree() returns false for this test
      process.argv = [...originalArgv]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider("OpenRouter")

      // Should be treated as free since it's in FREE_PROVIDERS first
      expect(provider).toEqual({ name: "OpenRouter", isFree: true })
    })

    it("should return DeepSeek provider when /useFree flag is present", async () => {
      // Add /useFree flag to argv
      process.argv = [...originalArgv, "/useFree"]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider(undefined) // No name provided

      expect(provider).toEqual({ name: "DeepSeek", isFree: true })
    })

    it("should return OpenAI provider when no /useFree flag and no name provided", async () => {
      // Ensure no /useFree flag
      process.argv = [...originalArgv]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider(undefined) // No name provided

      expect(provider).toEqual({ name: "OpenAI", isFree: false })
    })

    it("should return provider with correct isFree value for unknown provider when /useFree flag is present", async () => {
      // Add /useFree flag to argv
      process.argv = [...originalArgv, "/useFree"]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider("UnknownProvider")

      expect(provider).toEqual({ name: "UnknownProvider", isFree: true })
    })

    it("should return provider with correct isFree value for unknown provider when no /useFree flag", async () => {
      // Ensure no /useFree flag
      process.argv = [...originalArgv]

      const { getModelProvider } = await import("../models/index")
      const provider = getModelProvider("UnknownProvider")

      expect(provider).toEqual({ name: "UnknownProvider", isFree: false })
    })
  })

  describe("getAvailableProviders", () => {
    it("should return all free providers when /useFree flag is present", async () => {
      // Add /useFree flag to argv
      process.argv = [...originalArgv, "/useFree"]

      const { getAvailableProviders } = await import("../models/index")
      const providers = getAvailableProviders()

      // Should return 6 free providers
      expect(providers).toHaveLength(6)
      // All should be free
      expect(providers.every((p) => p.isFree)).toBe(true)
      // Should contain specific free providers
      const providerNames = providers.map((p) => p.name)
      expect(providerNames).toContain("DeepSeek")
      expect(providerNames).toContain("OpenRouter")
      expect(providerNames).toContain("Ollama")
    })

    it("should return all paid providers when no /useFree flag", async () => {
      // Ensure no /useFree flag
      process.argv = [...originalArgv]

      const { getAvailableProviders } = await import("../models/index")
      const providers = getAvailableProviders()

      // Should return 14 paid providers (including OpenRouter duplicate)
      expect(providers).toHaveLength(14)
      // All should be paid
      expect(providers.every((p) => !p.isFree)).toBe(true)
      // Should contain specific paid providers
      const providerNames = providers.map((p) => p.name)
      expect(providerNames).toContain("OpenAI")
      expect(providerNames).toContain("Anthropic")
      expect(providerNames).toContain("Google")
    })
  })

  describe("isFreeMode", () => {
    it("should return true when /useFree flag is present", async () => {
      // Add /useFree flag to argv
      process.argv = [...originalArgv, "/useFree"]

      const { isFreeMode } = await import("../models/index")
      expect(isFreeMode()).toBe(true)
    })

    it("should return false when no /useFree flag", async () => {
      // Ensure no /useFree flag
      process.argv = [...originalArgv]

      const { isFreeMode } = await import("../models/index")
      expect(isFreeMode()).toBe(false)
    })
  })
})
