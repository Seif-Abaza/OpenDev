import { Effect, Layer, Context } from "effect"
import type { Dependency, CveFinding } from "./types"
import { Log } from "@/util/log"

export namespace CveService {
  const log = Log.create({ service: "security.cve" })

  export interface Interface {
    readonly check: (deps: Dependency[]) => Effect.Effect<CveFinding[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/CveService") {}

  const CVE_INDEX: Record<string, CveFinding[]> = {
    "lodash": [
      { cve: "CVE-2024-23346", package: "lodash", severity: "high", description: "Prototype pollution in lodash", fixedIn: "4.17.21" },
    ],
    "axios": [
      { cve: "CVE-2023-45857", package: "axios", severity: "medium", description: "SSRF vulnerability in axios", fixedIn: "1.6.0" },
    ],
    "express": [
      { cve: "CVE-2024-29041", package: "express", severity: "medium", description: "Open redirect in express", fixedIn: "4.19.2" },
    ],
  }

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() =>
      Service.of({
        check: Effect.fn("CveService.check")(function* (deps: Dependency[]) {
          const findings: CveFinding[] = []

          for (const dep of deps) {
            const known = CVE_INDEX[dep.name]
            if (known) {
              findings.push(...known)
            }
          }

          return findings
        }),
      }),
    ),
  )
}
