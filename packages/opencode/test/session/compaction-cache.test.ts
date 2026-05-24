import { describe, expect, test } from "bun:test"
import { Effect, Layer, ManagedRuntime } from "effect"
import * as Stream from "effect/Stream"
import { Bus } from "../../src/bus"
import { Config } from "../../src/config/config"
import { Agent } from "../../src/agent/agent"
import { LLM } from "../../src/session/llm"
import { SessionCompaction } from "../../src/session/compaction"
import { Instance } from "../../src/project/instance"
import { Log } from "../../src/util/log"
import { Permission } from "../../src/permission"
import { Plugin } from "../../src/plugin"
import { tmpdir } from "../fixture/fixture"
import { Session } from "../../src/session"
import { MessageV2 } from "../../src/session/message-v2"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { SessionStatus } from "../../src/session/status"
import { ModelID, ProviderID } from "../../src/provider/schema"
import type { Provider } from "../../src/provider/provider"
import * as SessionProcessorModule from "../../src/session/processor"
import { Snapshot } from "../../src/snapshot"
import { ProviderTest } from "../fake/provider"

Log.init({ print: false })

const ref = {
  providerID: ProviderID.make("test"),
  modelID: ModelID.make("test-model"),
}

function createModel(): Provider.Model {
  return {
    id: "test-model",
    providerID: "test",
    name: "Test",
    limit: {
      context: 100_000,
      input: 100_000,
      output: 32_000,
    },
    cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
    capabilities: {
      toolcall: true,
      attachment: false,
      reasoning: false,
      temperature: true,
      input: { text: true, image: false, audio: false, video: false },
      output: { text: true, image: false, audio: false, video: false },
    },
    api: { npm: "@ai-sdk/anthropic" },
    options: {},
  } as Provider.Model
}

const wide = () => ProviderTest.fake({ model: createModel() })

async function user(sessionID: SessionID, text: string) {
  const msg = await Session.updateMessage({
    id: MessageID.ascending(),
    role: "user",
    sessionID,
    agent: "build",
    model: ref,
    time: { created: Date.now() },
  })
  await Session.updatePart({
    id: PartID.ascending(),
    messageID: msg.id,
    sessionID,
    type: "text",
    text,
  })
  return msg
}

function llm() {
  const queue: Array<Stream.Stream<LLM.Event, unknown>> = []

  return {
    push(stream: Stream.Stream<LLM.Event, unknown>) {
      queue.push(stream)
    },
    layer: Layer.succeed(
      LLM.Service,
      LLM.Service.of({
        stream: (input) => {
          const stream = queue.shift() ?? Stream.empty
          return stream.pipe(Stream.mapEffect((event) => Effect.succeed(event)))
        },
      }),
    ),
  }
}

function liveRuntime(layer: Layer.Layer<LLM.Service>, provider = ProviderTest.fake()) {
  const bus = Bus.layer
  const status = SessionStatus.layer.pipe(Layer.provide(bus))
  const processor = SessionProcessorModule.SessionProcessor.layer
  return ManagedRuntime.make(
    Layer.mergeAll(SessionCompaction.layer.pipe(Layer.provide(processor)), processor, bus, status).pipe(
      Layer.provide(provider.layer),
      Layer.provide(Session.defaultLayer),
      Layer.provide(Snapshot.defaultLayer),
      Layer.provide(layer),
      Layer.provide(Permission.defaultLayer),
      Layer.provide(Agent.defaultLayer),
      Layer.provide(Plugin.defaultLayer),
      Layer.provide(status),
      Layer.provide(bus),
      Layer.provide(Config.defaultLayer),
    ),
  )
}

function makeFinishStream() {
  return Stream.make(
    { type: "start" } satisfies LLM.Event,
    { type: "text-start" } satisfies LLM.Event,
    { type: "text-delta", text: "" } satisfies LLM.Event,
    { type: "text-end" } satisfies LLM.Event,
    {
      type: "finish-step",
      finishReason: "stop",
      rawFinishReason: "stop",
      response: { id: "res", modelId: "test-model", timestamp: new Date() },
      providerMetadata: undefined,
      usage: {
        inputTokens: 10,
        outputTokens: 5,
        totalTokens: 15,
        inputTokenDetails: {},
        outputTokenDetails: {},
      },
    } satisfies LLM.Event,
    {
      type: "finish",
      finishReason: "stop",
      rawFinishReason: "stop",
      totalUsage: {
        inputTokens: 10,
        outputTokens: 5,
        totalTokens: 15,
        inputTokenDetails: {},
        outputTokenDetails: {},
      },
    } satisfies LLM.Event,
  )
}

describe("compaction cache behavior", () => {
  test("toModelMessagesEffect is called once when process() is invoked once", async () => {
    let callCount = 0

    const orig = MessageV2.toModelMessagesEffect
    const mockFn = (msgs: any, model: any, opts?: any) => {
      callCount++
      return orig(msgs, model, opts)
    }
    MessageV2.toModelMessagesEffect = mockFn
    try {
      await using tmp = await tmpdir()
      await Instance.provide({
        directory: tmp.path,
        fn: async () => {
          const session = await Session.create({})
          const msg = await user(session.id, "hello")
          const msgs = await Session.messages({ sessionID: session.id })

          const stub = llm()
          stub.push(makeFinishStream())

          const rt = liveRuntime(stub.layer, wide())
          try {
            await rt.runPromise(
              SessionCompaction.Service.use((svc) =>
                svc.process({
                  parentID: msg.id,
                  messages: msgs,
                  sessionID: session.id,
                  auto: true,
                }),
              ),
            )
            expect(callCount).toBe(1)
          } finally {
            await rt.dispose()
          }
        },
      })
    } finally {
      MessageV2.toModelMessagesEffect = orig
    }
  })

  test("toModelMessagesEffect is called twice when called with different message sets", async () => {
    let callCount = 0

    const orig = MessageV2.toModelMessagesEffect
    const mockFn = (msgs: any, model: any, opts?: any) => {
      callCount++
      return orig(msgs, model, opts)
    }
    MessageV2.toModelMessagesEffect = mockFn
    try {
      await using tmp = await tmpdir()
      await Instance.provide({
        directory: tmp.path,
        fn: async () => {
          const session = await Session.create({})
          const msg1 = await user(session.id, "first")
          const msgs1 = await Session.messages({ sessionID: session.id })

          const stub = llm()
          stub.push(makeFinishStream())

          const rt = liveRuntime(stub.layer, wide())
          try {
            await rt.runPromise(
              SessionCompaction.Service.use((svc) =>
                svc.process({
                  parentID: msg1.id,
                  messages: msgs1,
                  sessionID: session.id,
                  auto: true,
                }),
              ),
            )
            expect(callCount).toBe(1)

            const msg2 = await user(session.id, "second")
            const msgs2 = await Session.messages({ sessionID: session.id })

            stub.push(makeFinishStream())

            await rt.runPromise(
              SessionCompaction.Service.use((svc) =>
                svc.process({
                  parentID: msg2.id,
                  messages: msgs2,
                  sessionID: session.id,
                  auto: true,
                }),
              ),
            )
            expect(callCount).toBe(2)
          } finally {
            await rt.dispose()
          }
        },
      })
    } finally {
      MessageV2.toModelMessagesEffect = orig
    }
  })

  test("process() returns 'continue' when compaction completes successfully", async () => {
    await using tmp = await tmpdir()
    await Instance.provide({
      directory: tmp.path,
      fn: async () => {
        const session = await Session.create({})
        const msg = await user(session.id, "hello")
        const msgs = await Session.messages({ sessionID: session.id })

        const stub = llm()
        stub.push(makeFinishStream())

        const rt = liveRuntime(stub.layer, wide())
        try {
          const result = await rt.runPromise(
            SessionCompaction.Service.use((svc) =>
              svc.process({
                parentID: msg.id,
                messages: msgs,
                sessionID: session.id,
                auto: true,
              }),
            ),
          )
          expect(result).toBe("continue")
        } finally {
          await rt.dispose()
        }
      },
    })
  })
})
