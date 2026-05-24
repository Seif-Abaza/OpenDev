import { expect, test } from "bun:test"
import { SessionStatus } from "../../src/session/status"

test("SessionStatus.Info busy variant accepts phase field", () => {
  const result = SessionStatus.Info.safeParse({ type: "busy", phase: "loading" })
  expect(result.success).toBe(true)
})

test("SessionStatus.Info busy variant accepts step and totalSteps", () => {
  const result = SessionStatus.Info.safeParse({ type: "busy", phase: "llm", step: 2, totalSteps: 5 })
  expect(result.success).toBe(true)
})

test("SessionStatus.Info busy variant accepts toolName", () => {
  const result = SessionStatus.Info.safeParse({ type: "busy", phase: "tool", toolName: "read" })
  expect(result.success).toBe(true)
})

test("SessionStatus.Info busy variant accepts all phase enum values", () => {
  for (const phase of ["loading", "preparing", "llm", "tool", "compacting"] as const) {
    const result = SessionStatus.Info.safeParse({ type: "busy", phase })
    expect(result.success).toBe(true)
  }
})

test("SessionStatus.Info busy variant works without any optional fields", () => {
  const result = SessionStatus.Info.safeParse({ type: "busy" })
  expect(result.success).toBe(true)
})

test("SessionStatus.Info idle variant unchanged", () => {
  const result = SessionStatus.Info.safeParse({ type: "idle" })
  expect(result.success).toBe(true)
})

test("SessionStatus.Info retry variant unchanged", () => {
  const result = SessionStatus.Info.safeParse({
    type: "retry",
    attempt: 1,
    message: "error",
    next: Date.now() + 5000,
  })
  expect(result.success).toBe(true)
})
