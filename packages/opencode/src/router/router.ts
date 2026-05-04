import { Effect, Layer, Context } from "effect"
import { RouteKind, ComplexityScore, RouteDecision, RoutingWeights, type RoutingWeights as RoutingWeightsType } from "./types"
import { Config } from "@/config/config"
import { Log } from "@/util/log"

export type RouteEvent = {
  readonly kind: RouteKind
  readonly score: ComplexityScore
  readonly input: string
  readonly timestamp: number
}

export namespace Router {
  const log = Log.create({ service: "router" })

  export interface Interface {
    readonly classify: (input: string) => Effect.Effect<RouteKind>
    readonly score: (input: string) => Effect.Effect<ComplexityScore>
    readonly select: (input: string) => Effect.Effect<RouteDecision>
    readonly updateWeights: (event: RouteEvent) => Effect.Effect<void>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/Router") {}

  const CODEC_KEYWORDS: Record<string, RouteKind> = {
    code: "code",
    function: "code",
    class: "code",
    implement: "code",
    refactor: "code",
    bug: "code",
    fix: "code",
    security: "security",
    vuln: "security",
    cve: "security",
    exploit: "security",
    api: "api",
    endpoint: "api",
    sdk: "api",
    openapi: "api",
    simulate: "simulation",
    "dry-run": "simulation",
    analyze: "analysis",
    explain: "analysis",
    review: "analysis",
  }

  const classifyInput = Effect.fn("Router.classify")(function* (input: string) {
    const lower = input.toLowerCase()
    const words = lower.split(/\s+/)

    const scores: Record<string, number> = {}
    for (const word of words) {
      const kind = CODEC_KEYWORDS[word]
      if (kind) {
        scores[kind] = (scores[kind] ?? 0) + 1
      }
    }

    if (Object.keys(scores).length === 0) return "code" as RouteKind

    return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0] as RouteKind
  })

  const computeComplexity = Effect.fn("Router.computeComplexity")(function* (input: string) {
    const tokenEstimate = input.length / 4
    const codeIndicators = (input.match(/[{}();]/g) ?? []).length
    const nestedDepth = Math.min((input.match(/\{/g) ?? []).length, 10)

    const score = Math.min(
      1,
      tokenEstimate / 4000 * 0.4 +
        codeIndicators / 100 * 0.3 +
        nestedDepth / 10 * 0.3,
    )

    return Math.round(score * 100) / 100 as ComplexityScore
  })

  const computeConfidence = Effect.fn("Router.computeConfidence")(function* (
    kind: RouteKind,
    score: ComplexityScore,
  ) {
    const keywordMatchConfidence = kind === "code" ? 0.5 : 0.8
    return Math.min(1, keywordMatchConfidence + score * 0.3) as ComplexityScore
  })

  const capabilityForRoute: Record<RouteKind, string[]> = {
    code: [],
    analysis: ["ast-scan"],
    security: ["security-scan", "cve-check", "ast-scan"],
    api: ["json-to-types", "openapi-infer", "sdk-generator"],
    simulation: ["simulation-runner"],
  }

  export const layer: Layer.Layer<Service, never, Config.Service> = Layer.effect(
    Service,
    Effect.gen(function* () {
      return Service.of({
        classify: (input) => classifyInput(input),

        score: (input) => computeComplexity(input),

        select: Effect.fn("Router.select")(function* (input: string) {
          const kind = yield* classifyInput(input)
          const score = yield* computeComplexity(input)
          const confidence = yield* computeConfidence(kind, score)

          return {
            kind,
            score,
            capabilities: capabilityForRoute[kind] ?? [],
            confidence,
          } as RouteDecision
        }),

        updateWeights: Effect.fn("Router.updateWeights")(function* () {
          yield* Effect.sync(() => log.info("weight update requested"))
        }),
      })
    }),
  )
}
