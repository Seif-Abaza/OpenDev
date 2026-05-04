import { Effect, Scope } from "effect"
import type { RouteKind } from "@/router/types"

export type CapabilityID = string & { readonly CapabilityID: unique symbol }

export type CapabilityState = "unloaded" | "loading" | "ready" | "error"

export interface Capability<A = any, E = never, R = never> {
  readonly id: CapabilityID
  readonly name: string
  readonly description: string
  readonly routeKinds: RouteKind[]
  readonly deps: CapabilityID[]
  readonly init: Effect.Effect<A, E, R | Scope.Scope>
  readonly state: CapabilityState
}
