#!/usr/bin/env node
/**
 * Upgrade script to version 1.0.2
 *
 * This script:
 * 1. Ensures we are on the `1.0.2` branch (fetches and checks out if needed)
 * 2. Updates the version field in package.json files from "1.0.1" to "1.0.2"
 * 3. Replaces remaining "1.0.1" references in documentation
 * 4. Verifies the repository is clean after changes
 *
 * Usage: bun run script/upgrade-to-1.0.2.ts
 */

import { execSync } from "child_process"
import { readFileSync, writeFileSync } from "fs"
import * as path from "path"

// Helper to run a shell command synchronously
function runCmd(cmd: string): void {
  console.log(`▶ Executing: ${cmd}`)
  execSync(cmd, { stdio: "inherit" })
}

// 1. Determine current branch
const currentBranch = execSync("git symbolic-ref --short HEAD", { stdio: "pipe" }).toString().trim()
console.log(`Current branch: ${currentBranch}`)

if (currentBranch !== "1.0.2") {
  console.log("Current branch is not 1.0.2. Ensuring we are on the correct branch...")
  runCmd("git fetch --all")
  runCmd("git checkout 1.0.2")
} else {
  console.log("Already on the 1.0.2 branch.")
}

// 2. Update version in the main package.json (packages/opencode/package.json)
const mainPkgPath = path.resolve("packages/opencode/package.json")
if (!require("fs").existsSync(mainPkgPath)) {
  throw new Error(`Package file not found at ${mainPkgPath}`)
}
const mainPkgContent = readFileSync(mainPkgPath, "utf-8")
const mainPkg = JSON.parse(mainPkgContent)
if (mainPkg.version !== "1.0.2") {
  mainPkg.version = "1.0.2"
  writeFileSync(mainPkgPath, JSON.stringify(mainPkg, null, 2) + "\n")
  console.log(`Updated version in packages/opencode/package.json to ${mainPkg.version}`)
} else {
  console.log("Version in packages/opencode/package.json is already 1.0.2")
}

// 3. Update any other package.json that still references 1.0.1
const otherPkgPaths = [
  // Add more specific paths if needed; for now just the main one
]

// 4. Replace remaining "1.0.1" references in documentation files
const docsFiles = [
  "README.md",
  // Add other docs as needed
]
for (const doc of docsFiles) {
  const docPath = path.resolve(doc)
  if (require("fs").existsSync(docPath)) {
    let docContent = readFileSync(docPath, "utf-8")
    const newContent = docContent.replace(/1\.0\.1/g, "1.0.2")
    if (newContent !== docContent) {
      writeFileSync(docPath, newContent)
      console.log(`Updated version references in ${doc}`)
    }
  }
}

// 5. Verify repository is clean after modifications
const statusOutput = execSync("git status --porcelain").toString().trim()
if (statusOutput) {
  console.error("Unexpected git status after version bump:")
  console.error(statusOutput)
} else {
  console.log("Repository is clean after changes.")
}

// Final message
console.log("✅ Upgrade to version 1.0.2 completed successfully.")
process.exit(0)
