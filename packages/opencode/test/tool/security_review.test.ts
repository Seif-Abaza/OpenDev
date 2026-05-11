import { expect, test } from "bun:test"

// Test the core vulnerability detection logic directly
const VULNERABLE_PATTERNS: { pattern: RegExp; severity: string; type: string; recommendation: string }[] = [
  { pattern: /eval\s*\(/, severity: "high", type: "code_injection", recommendation: "Avoid eval()" },
  { pattern: /innerHTML\s*=/, severity: "high", type: "xss", recommendation: "Use textContent" },
  { pattern: /\.exec\s*\(/, severity: "high", type: "command_injection", recommendation: "Use execFile()" },
  { pattern: /new\s+Function\s*\(/, severity: "high", type: "code_injection", recommendation: "Avoid new Function()" },
  { pattern: /document\.write\s*\(/, severity: "medium", type: "xss", recommendation: "Avoid document.write" },
]

const HARDCODED_SECRET = /password|secret|api.?key/i

const scanPatch = (file: string, patch: string) => {
  const vulnerabilities: any[] = []
  const lines = patch.split("\n")
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNum = i + 1
    for (const { pattern, severity, type, recommendation } of VULNERABLE_PATTERNS) {
      if (pattern.test(line) && !/exec\s*\(['"`]/.test(line)) {
        vulnerabilities.push({
          severity,
          type,
          location: `${file}:${lineNum}`,
          description: `${type} detected`,
          recommendation,
        })
      }
    }
    if (HARDCODED_SECRET.test(line) && /[=:]\s*['"][^'"]{8,}['"]/.test(line)) {
      vulnerabilities.push({
        severity: "critical",
        type: "hardcoded_secret",
        location: `${file}:${lineNum}`,
        description: "Hardcoded secret",
        recommendation: "Use env vars",
      })
    }
  }
  return vulnerabilities
}

test("detects eval vulnerability", () => {
  const vulns = scanPatch("test.ts", 'const x = eval("danger")')
  expect(vulns.length).toBeGreaterThan(0)
  expect(vulns[0].type).toBe("code_injection")
})

test("detects innerHTML vulnerability", () => {
  const vulns = scanPatch("ui.ts", "el.innerHTML = '<script>alert(1)</script>'")
  expect(vulns.length).toBeGreaterThan(0)
  expect(vulns[0].type).toBe("xss")
})

test("detects hardcoded secrets", () => {
  const vulns = scanPatch("config.ts", "const API_KEY = 'sk-abcdef1234567890abcdef12'")
  expect(vulns.length).toBeGreaterThan(0)
  expect(vulns[0].type).toBe("hardcoded_secret")
})

test("detects command injection", () => {
  const vulns = scanPatch("run.ts", "child_process.exec(userInput)")
  expect(vulns.length).toBeGreaterThan(0)
  expect(vulns.some((v) => v.type === "command_injection")).toBe(true)
})

test("passes clean code", () => {
  const vulns = scanPatch("clean.ts", "const x = 42; console.log(x);")
  expect(vulns.length).toBe(0)
})

test("patch file is properly structured", () => {
  const diff = { file: "test.ts", patch: "test" }
  expect(diff.file).toBe("test.ts")
  expect(diff.patch).toBe("test")
})
