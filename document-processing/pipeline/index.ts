import { parseDocument } from "../parsers/index"
import { chunkDocument, type Chunk, type ChunkOptions } from "./chunker"
import { createEmbedder, type Embedder } from "./embedder"
import { generateSkill, generateSkills } from "./skill-generator"

export interface PipelineResult {
  chunks: Chunk[]
}

export interface PipelineOptions {
  chunkOptions?: ChunkOptions
}

export async function processFile(filePath: string, options: PipelineOptions = {}): Promise<PipelineResult> {
  const doc = await parseDocument(filePath)
  const chunks = chunkDocument(doc, options.chunkOptions)
  return { chunks }
}

export async function processFileWithEmbeddings(
  filePath: string,
  options: PipelineOptions = {},
): Promise<{ chunks: Chunk[]; embedder: Embedder }> {
  const { chunks } = await processFile(filePath, options)
  const embedder = createEmbedder()
  embedder.embed(chunks)
  return { chunks, embedder }
}

export async function processAndGenerateSkill(
  filePath: string,
  options: PipelineOptions & { outputDir?: string } = {},
): Promise<{ skillPath: string; chunks: Chunk[] }> {
  const doc = await parseDocument(filePath)
  const { skillPath } = await generateSkill(doc, {
    chunkOptions: options.chunkOptions,
    outputDir: options.outputDir,
  })
  const chunks = chunkDocument(doc, options.chunkOptions)
  return { skillPath, chunks }
}

export async function processAndGenerateSkills(
  filePaths: string[],
  options: PipelineOptions & { outputDir?: string } = {},
): Promise<{ skillPaths: string[]; chunks: Chunk[] }> {
  const docs = await Promise.all(filePaths.map((fp) => parseDocument(fp)))
  const { skillPaths } = await generateSkills(docs, {
    chunkOptions: options.chunkOptions,
    outputDir: options.outputDir,
  })
  const chunks = docs.flatMap((doc) => chunkDocument(doc, options.chunkOptions))
  return { skillPaths, chunks }
}

export { type Chunk, type ChunkOptions } from "./chunker"
export { type Embedder, type Embedding } from "./embedder"
export { type SkillDefinition, type SkillGenerationOptions } from "./skill-generator"
