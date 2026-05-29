import type { ParsedDocument } from "../parsers/types"

export interface Chunk {
  text: string
  index: number
  metadata: {
    source: string
    format: string
    heading?: string
    level?: number
    startChar: number
    endChar: number
  }
}

export interface ChunkOptions {
  maxSize?: number
  overlap?: number
  respectSections?: boolean
}

const DEFAULT_MAX_SIZE = 2000
const DEFAULT_OVERLAP = 200

export function chunkDocument(doc: ParsedDocument, options: ChunkOptions = {}): Chunk[] {
  const maxSize = options.maxSize ?? DEFAULT_MAX_SIZE
  const overlap = options.overlap ?? DEFAULT_OVERLAP
  const chunks: Chunk[] = []

  if (options.respectSections !== false && doc.sections && doc.sections.length > 0) {
    for (const section of doc.sections) {
      const sectionChunks = splitText(section.content, maxSize, overlap, {
        source: doc.filePath,
        format: doc.format,
        heading: section.heading,
        level: section.level,
      })
      chunks.push(...sectionChunks)
    }
  } else {
    const plainChunks = splitText(doc.content, maxSize, overlap, {
      source: doc.filePath,
      format: doc.format,
    })
    chunks.push(...plainChunks)
  }

  return chunks
}

function splitText(
  text: string,
  maxSize: number,
  overlap: number,
  baseMeta: { source: string; format: string; heading?: string; level?: number },
): Chunk[] {
  if (text.length <= maxSize) {
    return [
      {
        text,
        index: 0,
        metadata: { ...baseMeta, startChar: 0, endChar: text.length },
      },
    ]
  }

  const chunks: Chunk[] = []
  let start = 0
  let index = 0

  while (start < text.length) {
    let end = Math.min(start + maxSize, text.length)

    if (end < text.length) {
      const boundary = findBoundary(text, end)
      if (boundary > start + maxSize / 2) {
        end = boundary
      }
    }

    chunks.push({
      text: text.slice(start, end).trim(),
      index: index++,
      metadata: { ...baseMeta, startChar: start, endChar: end },
    })

    start = end - overlap
    if (start >= end) break
  }

  return chunks
}

function findBoundary(text: string, from: number): number {
  const searchStart = Math.max(0, from - 200)
  const searchRegion = text.slice(searchStart, from + 200)

  const newlineIdx = searchRegion.lastIndexOf("\n\n", from - searchStart)
  if (newlineIdx > 0) return searchStart + newlineIdx + 1

  const sentenceIdx = searchRegion.lastIndexOf(". ", from - searchStart)
  if (sentenceIdx > 0) return searchStart + sentenceIdx + 2

  const spaceIdx = searchRegion.lastIndexOf(" ", from - searchStart)
  if (spaceIdx > 0) return searchStart + spaceIdx + 1

  return from
}
