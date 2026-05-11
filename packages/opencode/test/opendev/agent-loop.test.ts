import { expect, test, describe } from "bun:test"
import { Effect, Layer } from "effect"
import { AgentLoop } from "../../src/opendev/agent-loop"
import { OpenDevConfig } from "../../src/opendev/config"
import { Sandbox } from "../../src/opendev/sandbox"
import { MCPReadiness } from "../../src/opendev/mcp-readiness"
import { CVEWorker } from "../../src/opendev/cve/worker"
import { AgentRegistry } from "../../src/opendev/types"
import type { TaskSpecification } from "../../src/opendev/types"
import { PoWEngine } from "../../src/opendev/security/pow-engine"
import { CVELearning } from "../../src/opendev/security/cve-learning"
import { AppFileSystem } from "../../src/filesystem"
import { Provider } from "../../src/provider/provider"

// ─────────────────────────────────────────────────────────────
// MOCK DEPENDENCIES
// ─────────────────────────────────────────────────────────────

const mockProviderLayer = Layer.effect(
  Provider.Service as any,
  Effect.sync(
    () =>
      ({
        getModel: () => Effect.succeed({}),
        getLanguage: () => Effect.succeed({}),
        list: () => Effect.succeed({}),
        getProvider: () => Effect.succeed({}),
        closest: () => Effect.succeed(undefined),
        getSmallModel: () => Effect.succeed(undefined),
        defaultModel: () => Effect.succeed({}),
      }) as any,
  ),
)

const mockMCPLayer = (isReady: boolean) =>
  Layer.effect(
    MCPReadiness.Service,
    Effect.sync(() =>
      MCPReadiness.Service.of({
        check: () =>
          Effect.succeed({
            ready: isReady,
            available: isReady ? ["tool1"] : [],
            missing: isReady ? [] : ["playwright"],
            failed: [],
            details: {},
          }),
        ping: Effect.succeed(isReady),
      }),
    ),
  )

const mockPoWLayer = Layer.effect(
  PoWEngine.Service as any,
  Effect.sync(() =>
    ({
      generateReport: () => Effect.succeed({}),
      getKaliMethodology: () => ({}),
      generateCountermeasure: () => Effect.succeed({}),
    }) as any,
  ),
)

const mockCVELearningLayer = Layer.effect(
  CVELearning.Service,
  Effect.sync(() =>
    CVELearning.Service.of({
      startSync: Effect.void,
      scanForPatterns: () => Effect.succeed([]),
      getEnrichedCVE: () => Effect.succeed(null),
      getSyncStatus: () => Effect.succeed({ sources: {}, patternDBVersion: "0.1.0", nextScheduledSync: Date.now() }),
      getActivePatterns: () => Effect.succeed([]),
    }),
  ),
)

const mockCVELayer = Layer.effect(
  CVEWorker.Service,
  Effect.sync(
    () =>
      ({
        initialize: Effect.void,
        syncNow: Effect.succeed({}),
        startSync: Effect.succeed({} as any),
        queryBySeverity: () => Effect.succeed([]),
        queryByKeyword: () => Effect.succeed([]),
        count: Effect.succeed(0),
        fetchFromMitre: () => Effect.succeed([]),
        fetchFromGithub: () => Effect.succeed([]),
      }) as any,
  ),
)

function buildLayer(configDir?: string) {
  const configLayer = Layer.effect(
    OpenDevConfig.Service,
    Effect.sync(
      () =>
        ({
          configDir: configDir ?? "/home/user/.config/opendev",
          themesDir: "/home/user/.config/opendev/themes",
          projectsDir: "/home/user/.config/opendev/projects",
          cveDbPath: "/home/user/.config/opendev/cve/cve.db",
          load: () => Effect.succeed({}),
          save: () => Effect.void,
          validatePath: (c: string) => Effect.fail(new OpenDevConfig.ConfigError("not implemented", c)),
        }) as any,
    ),
  )

  return AgentLoop.layer.pipe(
    Layer.provide(mockProviderLayer),
    Layer.provide(mockMCPLayer(true)),
    Layer.provide(mockCVELayer),
    Layer.provide(Sandbox.defaultLayer),
    Layer.provide(configLayer),
    Layer.provide(AppFileSystem.defaultLayer),
  )
}

// ─────────────────────────────────────────────────────────────
// TESTS
// ─────────────────────────────────────────────────────────────

describe("AgentLoop", () => {
  test("has the correct service interface", () => {
    expect(AgentLoop.Service).toBeDefined()
    expect(AgentLoop.layer).toBeDefined()
    expect(AgentLoop.defaultLayer).toBeDefined()
  })

  test("executeTask returns MCP_FAILURE when MCP not ready", async () => {
    const badMcpLayer = Layer.effect(
      MCPReadiness.Service,
      Effect.sync(() =>
        MCPReadiness.Service.of({
          check: () =>
            Effect.succeed({
              ready: false,
              available: [],
              missing: ["playwright"],
              failed: [],
              details: { playwright: "not found" },
            }),
          ping: Effect.succeed(false),
        }),
      ),
    )

    const layer = AgentLoop.layer.pipe(
      Layer.provide(mockProviderLayer),
      Layer.provide(badMcpLayer),
      Layer.provide(mockCVELayer),
      Layer.provide(mockPoWLayer),
      Layer.provide(mockCVELearningLayer),
      Layer.provide(Sandbox.defaultLayer),
      Layer.provide(OpenDevConfig.defaultLayer),
      Layer.provide(AppFileSystem.defaultLayer),
    )

    const task: TaskSpecification = {
      id: "test-mcp",
      description: "MCP-required task",
      priority: "high",
      allowedTools: [{ name: "playwright", required: true }],
    }

    const result: any = await Effect.runPromise(
      Effect.gen(function* () {
        const loop = yield* AgentLoop.Service
        return yield* loop.executeTask(task)
      }).pipe(Effect.provide(layer)),
    )

    expect(result.status).toBe("MCP_FAILURE")
    expect(result.metrics.auditIterations).toBe(0)
  })

  test("executeTask respects allowedTools being empty (no MCP check)", async () => {
    const task: TaskSpecification = {
      id: "test-no-mcp",
      description: "Pure code gen",
      priority: "low",
      allowedTools: [],
    }

    const noMcpLayer = Layer.effect(
      MCPReadiness.Service,
      Effect.sync(() =>
        MCPReadiness.Service.of({
          check: () =>
            Effect.succeed({
              ready: true,
              available: [],
              missing: [],
              failed: [],
              details: {},
            }),
          ping: Effect.succeed(false),
        }),
      ),
    )

    const layer = AgentLoop.layer.pipe(
      Layer.provide(mockProviderLayer),
      Layer.provide(noMcpLayer),
      Layer.provide(mockCVELayer),
      Layer.provide(mockPoWLayer),
      Layer.provide(mockCVELearningLayer),
      Layer.provide(Sandbox.defaultLayer),
      Layer.provide(OpenDevConfig.defaultLayer),
      Layer.provide(AppFileSystem.defaultLayer),
    )

    const result: any = await Effect.runPromise(
      Effect.gen(function* () {
        const loop = yield* AgentLoop.Service
        return yield* loop.executeTask(task).pipe(Effect.exit)
      }).pipe(Effect.provide(layer)),
    )

    expect(result._tag).toBe("Failure")
  })

  test("rejects config outside ~/.config/opendev/", async () => {
    const badConfigLayer = Layer.effect(
      OpenDevConfig.Service,
      Effect.sync(
        () =>
          ({
            configDir: "/tmp/.config/opencode",
            themesDir: "/tmp/.config/opencode/themes",
            projectsDir: "/tmp/.config/opencode/projects",
            cveDbPath: "/tmp/.config/opencode/cve/cve.db",
            load: () => Effect.succeed({}),
            save: () => Effect.void,
            validatePath: (c: string) => Effect.fail(new OpenDevConfig.ConfigError("outside allowed dir", c)),
          }) as any,
      ),
    )

    const layer = AgentLoop.layer.pipe(
      Layer.provide(mockProviderLayer),
      Layer.provide(mockMCPLayer(true)),
      Layer.provide(mockCVELayer),
      Layer.provide(mockPoWLayer),
      Layer.provide(mockCVELearningLayer),
      Layer.provide(Sandbox.defaultLayer),
      Layer.provide(badConfigLayer),
      Layer.provide(AppFileSystem.defaultLayer),
    )

    const task: TaskSpecification = {
      id: "test-config",
      description: "Config isolation test",
      priority: "medium",
      allowedTools: [],
    }

    const exit: any = await Effect.runPromise(
      Effect.gen(function* () {
        const loop = yield* AgentLoop.Service
        return yield* loop.executeTask(task).pipe(Effect.exit)
      }).pipe(Effect.provide(layer)),
    )

    expect(exit._tag).toBe("Failure")
    const str = JSON.stringify(exit)
    expect(str).toContain("CONFIG_ISOLATION_VIOLATION")
  })
})

describe("AgentRegistry compliance", () => {
  test("all 8 agents present with unique IDs", () => {
    const names = Object.keys(AgentRegistry)
    expect(names.length).toBe(8)
    expect(names).toContain("DeepSeek Reasoner")
    expect(names).toContain("Nemotron 3 Super Free")
    expect(names).toContain("MiniMax M2.5 (free)")
    expect(names).toContain("Llama 3.3 70B Instruct (free)")
    expect(names).toContain("Elephant (free)")
    expect(names).toContain("Big Pickle")
    expect(names).toContain("Gemma 3 27B (free)")
    expect(names).toContain("LFM2.5-1.2B-Thinking (free)")
  })

  test("Nemotron veto signal is SECURITY_PASSED", () => {
    expect(AgentRegistry["Nemotron 3 Super Free"].vetoSignal).toBe("SECURITY_PASSED")
  })

  test("all agents have unique IDs", () => {
    const ids = Object.values(AgentRegistry).map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe("AgentLoop.layer composition", () => {
  test("defaultLayer provides all required dependencies", () => {
    // defaultLayer is a valid Layer
    expect(typeof AgentLoop.defaultLayer.pipe).toBe("function")
  })

  test("can be composed with different MCP readiness layers", () => {
    const customMCP = Layer.effect(
      MCPReadiness.Service,
      Effect.sync(() =>
        MCPReadiness.Service.of({
          check: () => Effect.succeed({ ready: true, available: [], missing: [], failed: [], details: {} }),
          ping: Effect.succeed(true),
        }),
      ),
    )

    const composed = AgentLoop.layer.pipe(
      Layer.provide(mockProviderLayer),
      Layer.provide(customMCP),
      Layer.provide(mockCVELayer),
      Layer.provide(mockPoWLayer),
      Layer.provide(mockCVELearningLayer),
      Layer.provide(Sandbox.defaultLayer),
      Layer.provide(OpenDevConfig.defaultLayer),
      Layer.provide(AppFileSystem.defaultLayer),
    )

    expect(composed).toBeDefined()
  })
})
