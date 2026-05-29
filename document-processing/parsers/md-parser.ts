import { readFile } from "node:fs/promises"
import { basename, extname } from "node:path"
import type { DocumentParser, ParsedDocument, ParseOptions } from "./types"

export const mdParser: DocumentParser = {
  supportedExtensions: [".md", ".markdown", ".mdown", ".mkd", ".mkdn", ".mdwn", ".mdtxt", ".mdtext"],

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
      format: "md",
      content: options?.maxContentLength ? content.slice(0, options.maxContentLength) : content,
      metadata,
      sections,
    }
  },
}

function extractSections(content: string): NonNullable<ParsedDocument["sections"]> {
  const lines = content.split("\n")
  const sections: NonNullable<ParsedDocument["sections"]> = []
  let currentHeading: string | undefined
  let currentLevel: number | undefined
  let currentLines: string[] = []

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      if (currentLines.length > 0 || currentHeading) {
        sections.push({
          heading: currentHeading,
          level: currentLevel,
          content: currentLines.join("\n").trim(),
          index: sections.length,
        })
      }
      currentHeading = headingMatch[2]
      currentLevel = headingMatch[1]?.length ?? 1
      currentLines = []
    } else {
      currentLines.push(line)
    }
  }

  if (currentLines.length > 0 || currentHeading) {
    sections.push({
      heading: currentHeading,
      level: currentLevel,
      content: currentLines.join("\n").trim(),
      index: sections.length,
    })
  }

  return sections
}

function extractMetadata(content: string, filePath: string): ParsedDocument["metadata"] {
  const metadata: ParsedDocument["metadata"] = {
    title: basename(filePath),
  }

  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/)
  if (frontmatterMatch?.[1]) {
    const frontmatter = frontmatterMatch[1]
    const titleMatch = frontmatter.match(/title:\s*["']?(.+?)["']?\s*$/m)
    if (titleMatch?.[1]) metadata.title = titleMatch[1]

    const authorMatch = frontmatter.match(/author:\s*["']?(.+?)["']?\s*$/m)
    if (authorMatch?.[1]) metadata.author = authorMatch[1]

    const dateMatch = frontmatter.match(/date:\s*["']?(.+?)["']?\s*$/m)
    if (dateMatch?.[1]) {
      const date = new Date(dateMatch[1])
      if (!isNaN(date.getTime())) {
        metadata.createdAt = date
        metadata.modifiedAt = date
      }
    }
  } else {
    const firstHeading = content.match(/^#\s+(.+)$/m)
    if (firstHeading?.[1]) metadata.title = firstHeading[1]
  }

  return metadata
}
