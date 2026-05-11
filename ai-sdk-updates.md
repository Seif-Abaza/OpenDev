# AI SDK & Dependency Upgrade Report

Generated: May 10, 2026

> Only minor/patch upgrades within the same major version are considered.
> Pre-release tracks (beta/rc) note the latest available version.
> Major version bumps are **excluded**.

---

## Vercel AI SDK (`@ai-sdk/*`) — All from [vercel/ai](https://github.com/vercel/ai/releases)

All packages stay within the same major.minor series — **patch-only upgrades**. No breaking changes.

### Core

| Package | Current | Target      | Bump        |
| ------- | ------- | ----------- | ----------- |
| `ai`    | 6.0.158 | **6.0.177** | +19 patches |

**What changed:** Security fixes (SSRF protection in `downloadBlob`, 2 GiB download size cap preventing OOM), per-step/chunk timeouts, `smoothStream` reasoning support, `Middleware` for JSON extraction, `DirectChatTransport`, telemetry interface.

### Provider Packages

| Package                     | Current | Target      | Bump        | Notes                                                                                          |
| --------------------------- | ------- | ----------- | ----------- | ---------------------------------------------------------------------------------------------- |
| `@ai-sdk/anthropic`         | 3.0.67  | **3.0.76**  | +9 patches  | Web search support, programmatic tool calling, cache control, reasoning chunk fix              |
| `@ai-sdk/openai`            | 3.0.48  | **3.0.63**  | +15 patches | PDF input, structured outputs default, custom tool aliases                                     |
| `@ai-sdk/amazon-bedrock`    | 4.0.93  | **4.0.103** | +10 patches | Session token support, dependency bumps                                                        |
| `@ai-sdk/azure`             | 3.0.49  | **3.0.64**  | +15 patches | Syncs with OpenAI provider                                                                     |
| `@ai-sdk/google`            | 3.0.53  | **3.0.71**  | +18 patches | Dynamic tool calling, new model IDs                                                            |
| `@ai-sdk/google-vertex`     | 4.0.95  | **4.0.125** | +30 patches | Dep bumps on `@ai-sdk/google`                                                                  |
| `@ai-sdk/xai`               | 3.0.75  | **3.0.89**  | +14 patches | Responses API default, video/file support, encrypted reasoning, `file_search` tool, `logprobs` |
| `@ai-sdk/mistral`           | 3.0.27  | **3.0.36**  | +9 patches  | Model ID updates                                                                               |
| `@ai-sdk/gateway`           | 3.0.80  | **3.0.112** | +32 patches | Most active dev; gateway improvements                                                          |
| `@ai-sdk/cohere`            | 3.0.27  | **3.0.35**  | +8 patches  | Minor feature additions                                                                        |
| `@ai-sdk/groq`              | 3.0.31  | **3.0.39**  | +8 patches  | Dep bumps on `@ai-sdk/openai-compatible`                                                       |
| `@ai-sdk/perplexity`        | 3.0.26  | **3.0.33**  | +7 patches  | Dep bumps                                                                                      |
| `@ai-sdk/deepinfra`         | 2.0.41  | **2.0.51**  | +10 patches | Dep bumps                                                                                      |
| `@ai-sdk/cerebras`          | 2.0.41  | **2.0.51**  | +10 patches | Dep bumps                                                                                      |
| `@ai-sdk/togetherai`        | 2.0.41  | **2.0.51**  | +10 patches | Env var name: `TOGETHER_API_KEY` now default                                                   |
| `@ai-sdk/openai-compatible` | 2.0.41  | **2.0.47**  | +6 patches  | Metadata extraction, kebab-case warning                                                        |
| `@ai-sdk/vercel`            | 2.0.39  | **2.0.49**  | +10 patches | Model ID updates, dep bumps                                                                    |

### Internal / Shared

| Package                  | Current | Target     | Bump       | Notes                                                                                                            |
| ------------------------ | ------- | ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| `@ai-sdk/provider`       | 3.0.8   | **3.0.10** | +2 patches | Minimal changes                                                                                                  |
| `@ai-sdk/provider-utils` | 4.0.23  | **4.0.27** | +4 patches | **Security:** SSRF protection (URL validation in `downloadBlob`), Unicode escape bypass fix in `secureJsonParse` |

### Priority: High — Security fixes in `provider-utils` (4.0.19) and `ai` core (6.0.116+)

---

## Other AI Providers

| Package                       | Current | Target    | Bump           | Repo / Changelog                                                                                                    |
| ----------------------------- | ------- | --------- | -------------- | ------------------------------------------------------------------------------------------------------------------- |
| `@openrouter/ai-sdk-provider` | 2.5.1   | **2.9.0** | +4 minors      | [releases](https://github.com/OpenRouterTeam/ai-sdk-provider/releases)                                              |
| `ai-gateway-provider`         | 3.1.2   | **3.1.3** | +1 patch       | [releases](https://github.com/cloudflare/ai/releases)                                                               |
| `gitlab-ai-provider`          | 6.4.2   | **6.6.0** | +2 minors      | [CHANGELOG](https://gitlab.com/vglafirov/gitlab-ai-provider/-/raw/main/CHANGELOG.md)                                |
| `venice-ai-sdk-provider`      | 2.0.1   | 2.0.1     | **No upgrade** | Already latest on the AI SDK v6 line (dist-tag `ai-v6`). The `latest` tag (1.1.19) is AI SDK v5 — do not downgrade. |

### `@openrouter/ai-sdk-provider` 2.5.1 → 2.9.0

- **v2.6:** Web search tool, unique tool call IDs fix, deterministic JSON serialization
- **v2.7:** Temperature per-model, Anthropic `eager_input_streaming`, reasoning events fix
- **v2.8:** Video generation support
- **v2.9:** Image URL query strings/fragments, `response_format` strict mode opt-out, duplicate tool-call events fix

### `ai-gateway-provider` 3.1.2 → 3.1.3

- Dependency bumps, build tool swap (tsup → tsdown). No API changes.

### `gitlab-ai-provider` 6.4.2 → 6.6.0

- **v6.5:** Claude Opus 4.7 model mapping
- **v6.6:** Anthropic prompt caching via `cache_control`

---

## Hono Ecosystem

| Package                    | Current | Target      | Bump            | Repo / Changelog                                                                                     |
| -------------------------- | ------- | ----------- | --------------- | ---------------------------------------------------------------------------------------------------- |
| `hono`                     | 4.10.7  | **4.12.18** | +22 patches     | [releases](https://github.com/honojs/hono/releases)                                                  |
| `hono-openapi`             | 1.1.2   | **1.3.0**   | +2 minors       | [releases](https://github.com/rhinobase/hono-openapi/releases)                                       |
| `@hono/node-server`        | 1.19.11 | **1.19.14** | +3 patches      | [releases](https://github.com/honojs/node-server/releases)                                           |
| `@hono/node-ws`            | 1.3.0   | **1.3.1**   | +1 patch        | [CHANGELOG](https://github.com/honojs/middleware/blob/main/packages/node-ws/CHANGELOG.md)            |
| `@hono/standard-validator` | 0.1.5   | **0.2.2**   | minor in 0.x    | [CHANGELOG](https://github.com/honojs/middleware/blob/main/packages/standard-validator/CHANGELOG.md) |
| `@hono/zod-validator`      | 0.4.2   | **0.8.0**   | multiple in 0.x | [CHANGELOG](https://github.com/honojs/middleware/blob/main/packages/zod-validator/CHANGELOG.md)      |

### `hono` 4.10.7 → 4.12.18 — **High Priority (security fixes)**

- **SECURITY:** Cache middleware `Vary: Authorization`/`Vary: Cookie` bypass → cross-user cache leak. JSX CSS injection. JWT `exp`/`nbf`/`iat` validation bypass. Unvalidated JSX tag names (HTML injection). `bodyLimit()` chunked request bypass. `serveStatic` repeated-slash middleware bypass. IPv6 IP restriction bypass.
- **Features:** `trailing-slash` `skip` option, `cache` `onCacheNotAvailable` option, CSS `classNameSlug`, `PickResponseByStatusCode` client type

### `hono-openapi` 1.1.2 → 1.3.0

- **v1.2:** Path param leakage fix, `generateOperationId` PascalCase, spec mutation fix
- **v1.3:** `resolver()` in `responses`, ArkType morph schemas, Zod v4 `z.date()` → `string/date-time`, `requestBody.required` fix

### `@hono/node-server` 1.19.11 → 1.19.14

- **v1.19.12:** Request draining fix for early 413 responses
- **v1.19.13:** **SECURITY** — `serveStatic` repeated slash handling bypass
- **v1.19.14:** Custom inspect for LightweightRequest/Response (fixes `console.log` TypeError)

### `@hono/node-ws` 1.3.0 → 1.3.1

- Package marked **deprecated**. WebSocket support is now built into `@hono/node-server` v2.

### `@hono/standard-validator` 0.1.5 → 0.2.2

- **v0.2.0:** Error handling respects `Response` type from hook
- **v0.2.2:** Wider `@standard-schema/spec` peer dep range

### `@hono/zod-validator` 0.4.2 → 0.8.0

- **v0.6.0:** Zod v4 support added
- **v0.8.0:** RPC typed 400 response; peer dep `hono >=4.10.0` (satisfied). May require TS adjustments if using RPC.

---

## Effect Ecosystem

| Package                 | Current       | Target            | Bump      | Notes                                                   |
| ----------------------- | ------------- | ----------------- | --------- | ------------------------------------------------------- |
| `effect`                | 4.0.0-beta.46 | **4.0.0-beta.65** | +19 betas | ⚠️ Pre-release; breaking changes expected between betas |
| `@effect/platform-node` | 4.0.0-beta.46 | **4.0.0-beta.65** | +19 betas | ⚠️ Same as effect — version-locked                      |

**Risk:** HIGH. Pre-release track with no semver guarantees. Review full diff between beta.46 and beta.65 before considering.

---

## Other Key Dependencies

| Package                     | Current | Target     | Bump           | Notes                                                                                                                                                                                                                     |
| --------------------------- | ------- | ---------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zod`                       | 4.1.8   | **4.4.3**  | +3 minors      | [releases](https://github.com/colinhacks/zod/releases) — ⚠️ v4.4.0 has bug-fix breaking changes (tuple defaults, `z.undefined()` required, safer `.merge()`, stricter string validators). Consider v4.3.x if risk-averse. |
| `@modelcontextprotocol/sdk` | 1.27.1  | **1.29.0** | +2 minors      | [releases](https://github.com/modelcontextprotocol/typescript-sdk/releases) — safe                                                                                                                                        |
| `remeda`                    | 2.26.0  | **2.34.0** | +8 minors      | [releases](https://github.com/remeda/remeda/releases) — safe                                                                                                                                                              |
| `shiki`                     | 3.20.0  | **3.23.0** | +3 minors      | [releases](https://github.com/shikijs/shiki/releases) — safe (3.x stays); v4.0.x is major                                                                                                                                 |
| `zod-to-json-schema`        | 3.24.5  | **3.25.2** | +1 minor       | [releases](https://github.com/StefanTerdell/zod-to-json-schema/releases) — safe                                                                                                                                           |
| `solid-js`                  | 1.9.10  | **1.9.12** | +2 patches     | [releases](https://github.com/solidjs/solid/releases)                                                                                                                                                                     |
| `@solidjs/router`           | 0.15.4  | **0.16.1** | minor in 0.x   | [CHANGELOG](https://github.com/solidjs/solid-router/blob/main/CHANGELOG.md) — fixed `action()`/`createAsync()` respect for `name`                                                                                         |
| `@solidjs/meta`             | 0.29.4  | 0.29.4     | **No upgrade** | Already latest                                                                                                                                                                                                            |
| `@opentui/core`             | 0.1.97  | **0.2.6**  | minor in 0.x   | ⚠️ 0.1→0.2 bump may have breaking changes ("debunification", type changes). [releases](https://github.com/anomalyco/opentui/releases)                                                                                     |
| `@opentui/solid`            | 0.1.97  | **0.2.6**  | minor in 0.x   | ⚠️ Same as core — version-locked                                                                                                                                                                                          |

### Pre-release / Beta Dependencies

| Package            | Current               | Target                 | Bump        | Notes                                                                                                                      |
| ------------------ | --------------------- | ---------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `drizzle-orm`      | 1.0.0-beta.19-d95b7a4 | **1.0.0-rc.2-e38a2ba** | beta→rc     | [releases](https://github.com/drizzle-team/drizzle-orm/releases) — **SQL injection fix in beta.20** (CWE-89), RC stage now |
| `drizzle-kit`      | 1.0.0-beta.19-d95b7a4 | **1.0.0-rc.2-e38a2ba** | beta→rc     | Must version-lock with drizzle-orm                                                                                         |
| `@pierre/diffs`    | 1.1.0-beta.18         | **1.1.21**             | beta→stable | Moving from beta to stable; safe upgrade                                                                                   |
| `@lydell/node-pty` | 1.2.0-beta.10         | **1.2.0-beta.12**      | +2 betas    | Same beta line — safe                                                                                                      |

### Platform / Infra

| Package                         | Current | Target       | Bump           | Notes                                                                                               |
| ------------------------------- | ------- | ------------ | -------------- | --------------------------------------------------------------------------------------------------- |
| `@aws-sdk/client-s3`            | 3.933.0 | **3.1045.0** | routine        | [releases](https://github.com/aws/aws-sdk-js-v3/releases)                                           |
| `@aws-sdk/credential-providers` | 3.993.0 | **3.1045.0** | routine        | Same repo — bump together                                                                           |
| `@parcel/watcher`               | 2.5.1   | **2.5.6**    | +5 patches     | [releases](https://github.com/parcel-bundler/watcher/releases) — SEGV fix, Watchman fix             |
| `@standard-schema/spec`         | 1.0.0   | **1.1.0**    | +1 minor       | [releases](https://github.com/standard-schema/standard-schema/releases) — adds Standard JSON Schema |
| `@actions/core`                 | 1.11.1  | 1.11.1       | **No upgrade** | Already latest on 1.x                                                                               |
| `@actions/github`               | 6.0.1   | 6.0.1        | **No upgrade** | Already latest on 6.x                                                                               |
| `yargs`                         | 18.0.0  | 18.0.0       | **No upgrade** | Already latest on 18.x                                                                              |

---

## Priority Summary

| Priority      | Packages                            | Reason                                                                               |
| ------------- | ----------------------------------- | ------------------------------------------------------------------------------------ |
| **🔴 High**   | `hono` 4.12.18                      | Multiple critical security fixes (cache leak, JWT bypass, XSS, SSRF, path traversal) |
| **🔴 High**   | `@ai-sdk/provider-utils` 4.0.27     | SSRF protection + unicode bypass security fixes                                      |
| **🔴 High**   | `@hono/node-server` 1.19.14         | Security fix for `serveStatic` bypass                                                |
| **🔴 High**   | `ai` 6.0.177                        | SSRF protection + OOM prevention                                                     |
| **🟡 Medium** | `drizzle-orm` rc.2                  | SQL injection fix (beta.20); moving to RC                                            |
| **🟡 Medium** | `zod` 4.4.3                         | Several bug-fix breaking changes; review before upgrading                            |
| **🟡 Medium** | `@openrouter/ai-sdk-provider` 2.9.0 | Web search, video gen, parallel tool call fixes                                      |
| **🟡 Medium** | `@ai-sdk/xai` 3.0.89                | Most active feature development (video, files, reasoning)                            |
| **🟢 Low**    | All other `@ai-sdk/*`               | Patch-only, safe                                                                     |

## Key Changelog Links

| Source                          | URL                                                             |
| ------------------------------- | --------------------------------------------------------------- |
| Vercel AI SDK                   | https://github.com/vercel/ai/releases                           |
| Hono                            | https://github.com/honojs/hono/releases                         |
| Hono middleware (validator, ws) | https://github.com/honojs/middleware                            |
| hono-openapi                    | https://github.com/rhinobase/hono-openapi/releases              |
| @hono/node-server               | https://github.com/honojs/node-server/releases                  |
| Effect-TS                       | https://github.com/Effect-TS/effect/releases                    |
| Zod                             | https://github.com/colinhacks/zod/releases                      |
| remeda                          | https://github.com/remeda/remeda/releases                       |
| shiki                           | https://github.com/shikijs/shiki/releases                       |
| MCP SDK                         | https://github.com/modelcontextprotocol/typescript-sdk/releases |
| Drizzle ORM                     | https://github.com/drizzle-team/drizzle-orm/releases            |
| OpenRouter Provider             | https://github.com/OpenRouterTeam/ai-sdk-provider/releases      |
| @opentui                        | https://github.com/anomalyco/opentui/releases                   |
| @parcel/watcher                 | https://github.com/parcel-bundler/watcher/releases              |
| @standard-schema/spec           | https://github.com/standard-schema/standard-schema/releases     |
| zod-to-json-schema              | https://github.com/StefanTerdell/zod-to-json-schema/releases    |
| @solidjs/router                 | https://github.com/solidjs/solid-router/blob/main/CHANGELOG.md  |
| Cloudflare AI Gateway           | https://github.com/cloudflare/ai/releases                       |
