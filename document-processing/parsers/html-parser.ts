import { readFile } from "node:fs/promises"
import { basename, extname } from "node:path"
import type { DocumentParser, ParsedDocument, ParseOptions } from "./types"

export const htmlParser: DocumentParser = {
  supportedExtensions: [".html", ".htm", ".xhtml"],

  canParse(filePath: string): boolean {
    const ext = extname(filePath).toLowerCase()
    return this.supportedExtensions.includes(ext)
  },

  async parse(filePath: string, options?: ParseOptions): Promise<ParsedDocument> {
    const content = await readFile(filePath, options?.encoding ?? "utf-8")
    const textContent = extractTextFromHtml(content)
    const sections = options?.parseSections ? extractSections(content) : undefined
    const metadata = options?.extractMetadata ? extractMetadata(content, filePath) : { title: basename(filePath) }

    return {
      filePath,
      format: "html",
      content: options?.maxContentLength ? textContent.slice(0, options.maxContentLength) : textContent,
      metadata,
      sections,
    }
  },
}

const SCRIPT_AND_STYLE_PATTERN = /<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/gi
const HTML_TAG_PATTERN = /<[^>]+>/g
const HTML_ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
}
const MULTI_SPACE_PATTERN = /\s+/g
const HEADING_TAG_PATTERN = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi
const METADATA_TITLE_PATTERN = /<title[^>]*>([\s\S]*?)<\/title>/i
const METADATA_AUTHOR_PATTERN = /<meta[^>]*name=["']author["'][^>]*content=["']([^"']+)["']/i
const METADATA_DATE_PATTERN = /<meta[^>]*name=["'](?:date|pubdate)["'][^>]*content=["']([^"']+)["']/i

function extractTextFromHtml(html: string): string {
  let text = html.replace(SCRIPT_AND_STYLE_PATTERN, "")
  text = text.replace(HTML_TAG_PATTERN, " ")

  for (const [entity, char] of Object.entries(HTML_ENTITY_MAP)) {
    text = text.replaceAll(entity, char)
  }

  return text.replace(MULTI_SPACE_PATTERN, " ").trim()
}

function extractSections(html: string): NonNullable<ParsedDocument["sections"]> {
  const sections: NonNullable<ParsedDocument["sections"]> = []
  let match: RegExpExecArray | null

  while ((match = HEADING_TAG_PATTERN.exec(html)) !== null) {
    if (!match[1] || !match[2]) continue
    const level = parseInt(match[1], 10)
    const headingText = match[2].replace(HTML_TAG_PATTERN, "").trim()

    sections.push({
      heading: headingText,
      level,
      content: "",
      index: sections.length,
    })
  }

  return sections
}

function extractMetadata(html: string, filePath: string): ParsedDocument["metadata"] {
  const metadata: ParsedDocument["metadata"] = {
    title: basename(filePath),
  }

  const titleMatch = html.match(METADATA_TITLE_PATTERN)
  if (titleMatch?.[1]) {
    metadata.title = titleMatch[1].trim()
  }

  const authorMatch = html.match(METADATA_AUTHOR_PATTERN)
  if (authorMatch?.[1]) {
    metadata.author = authorMatch[1].trim()
  }

  const dateMatch = html.match(METADATA_DATE_PATTERN)
  if (dateMatch?.[1]) {
    const date = new Date(dateMatch[1])
    if (!isNaN(date.getTime())) {
      metadata.createdAt = date
      metadata.modifiedAt = date
    }
  }

  return metadata
}
