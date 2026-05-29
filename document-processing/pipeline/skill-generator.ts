import { writeFile, mkdir } from "node:fs/promises"
import { join, basename } from "node:path"
import type { ParsedDocument } from "../parsers/types"
import { chunkDocument, type ChunkOptions } from "./chunker"
import { createEmbedder, type Embedding } from "./embedder"

export interface SkillDefinition {
  name: string
  description: string
  content: string
  metadata?: Record<string, unknown>
}

export interface SkillGenerationOptions {
  outputDir?: string
  chunkOptions?: ChunkOptions
}

function generateSkillName(filePath: string): string {
  const base = basename(filePath).replace(/\.[^.]+$/, "")
  return base
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
}

function generateDescription(doc: ParsedDocument, _embeddings: Embedding[]): string {
  const firstLine = doc.content.split("\n")[0]?.trim() ?? ""
  if (firstLine && firstLine.length < 150) {
    return firstLine
  }
  return `Skill generated from ${basename(doc.filePath)}`
}

function buildSkillContent(skill: SkillDefinition, _doc: ParsedDocument): string {
  const lines: string[] = []
  lines.push("---")
  lines.push(`name: ${skill.name}`)
  lines.push(`description: ${skill.description}`)
  if (skill.metadata) {
    lines.push("metadata:")
    for (const [key, value] of Object.entries(skill.metadata)) {
      if (typeof value === "string") {
        lines.push(`  ${key}: ${value}`)
      }
    }
  }
  lines.push("---")
  lines.push("")
  lines.push(`# ${skill.name}`)
  lines.push("")
  lines.push(skill.content)
  lines.push("")

  return lines.join("\n")
}

export async function generateSkill(
  doc: ParsedDocument,
  options: SkillGenerationOptions = {},
): Promise<{ skillPath: string }> {
  const chunks = chunkDocument(doc, options.chunkOptions)
  const embedder = createEmbedder()
  const embeddings = embedder.embed(chunks)

  const name = generateSkillName(doc.filePath)
  const description = generateDescription(doc, embeddings)
  const content = chunks.map((c) => c.text).join("\n\n")

  const skill: SkillDefinition = { name, description, content }

  const outputDir = options.outputDir ?? join(process.cwd(), ".agents", "skills", name)
  await mkdir(outputDir, { recursive: true })

  const skillPath = join(outputDir, "SKILL.md")
  const markdown = buildSkillContent(skill, doc)
  await writeFile(skillPath, markdown, "utf-8")

  return { skillPath }
}

export async function generateSkills(
  docs: ParsedDocument[],
  options: SkillGenerationOptions = {},
): Promise<{ skillPaths: string[] }> {
  const results = await Promise.all(docs.map((doc) => generateSkill(doc, options)))
  return { skillPaths: results.map((r) => r.skillPath) }
}
