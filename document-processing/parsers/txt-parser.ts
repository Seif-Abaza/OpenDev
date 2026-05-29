import { readFile } from "node:fs/promises"
import { basename, extname } from "node:path"
import type { DocumentParser, ParsedDocument, ParseOptions } from "./types"

export const txtParser: DocumentParser = {
  supportedExtensions: [".txt", ".text", ".log"],

  canParse(filePath: string): boolean {
    const ext = extname(filePath).toLowerCase()
    return this.supportedExtensions.includes(ext)
  },

  async parse(filePath: string, options?: ParseOptions): Promise<ParsedDocument> {
    const content = await readFile(filePath, options?.encoding ?? "utf-8")
    const sections = options?.parseSections ? extractSections(content) : undefined
    const metadata = options?.extractMetadata ? extractMetadata(content, filePath) : { title: basename(filePath) }

    return {
      filePath,
      format: "txt",
      content: options?.maxContentLength ? content.slice(0, options.maxContentLength) : content,
      metadata,
      sections,
    }
  },
}

const HEADING_PATTERN = /^#{1,6}\s+(.+)$/m
const DOUBLE_NEWLINE_PATTERN = /\n\n+/

function extractSections(content: string): NonNullable<ParsedDocument["sections"]> {
  const sections: NonNullable<ParsedDocument["sections"]> = []
  const paragraphs = content.split(DOUBLE_NEWLINE_PATTERN)

  paragraphs.forEach((paragraph, index) => {
    const trimmed = paragraph.trim()
    if (trimmed.length > 0) {
      const headingMatch = trimmed.match(HEADING_PATTERN)
      sections.push({
        heading: headingMatch?.[1] ?? `Paragraph ${index + 1}`,
        level: headingMatch ? (headingMatch[0].split(" ")[0]?.length ?? 1) : undefined,
        content: trimmed,
        index,
      })
    }
  })

  return sections
}

function extractMetadata(content: string, filePath: string): ParsedDocument["metadata"] {
  const metadata: ParsedDocument["metadata"] = {
    title: basename(filePath),
  }

  const firstLine = content.split("\n")[0]
  if (firstLine && firstLine.length < 100) {
    metadata.title = firstLine.trim()
  }

  return metadata
}
