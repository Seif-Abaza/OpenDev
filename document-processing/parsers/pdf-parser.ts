import { basename, extname } from "node:path"
import { pdftotext } from "./pdf_tools/pdftotext"
import { pdfinfo } from "./pdf_tools/pdfinfo"
import type { DocumentParser, ParsedDocument, ParseOptions } from "./types"

export const pdfParser: DocumentParser = {
  supportedExtensions: [".pdf"],

  canParse(filePath: string): boolean {
    const ext = extname(filePath).toLowerCase()
    return this.supportedExtensions.includes(ext)
  },

  async parse(filePath: string, options?: ParseOptions): Promise<ParsedDocument> {
    const textResult = await pdftotext(filePath, undefined, { layout: true })
    const content = textResult.stdout

    const metadata = options?.extractMetadata ? await extractMetadata(filePath) : { title: basename(filePath) }

    return {
      filePath,
      format: "pdf",
      content: options?.maxContentLength ? content.slice(0, options.maxContentLength) : content,
      metadata,
      sections: undefined,
    }
  },
}

async function extractMetadata(filePath: string): Promise<ParsedDocument["metadata"]> {
  const metadata: ParsedDocument["metadata"] = {
    title: basename(filePath),
  }

  try {
    const infoResult = await pdfinfo(filePath)
    if (infoResult.code === 0 && infoResult.stdout) {
      const info = parsePdfInfo(infoResult.stdout)
      if (info.Title) metadata.title = info.Title
      if (info.Author) metadata.author = info.Author
      if (info.CreationDate) {
        const date = new Date(info.CreationDate)
        if (!isNaN(date.getTime())) {
          metadata.createdAt = date
        }
      }
      if (info.ModDate) {
        const date = new Date(info.ModDate)
        if (!isNaN(date.getTime())) {
          metadata.modifiedAt = date
        }
      }
      if (info.Pages) {
        metadata.pageCount = parseInt(info.Pages, 10)
      }
    }
  } catch {
    // Ignore errors and use defaults
  }

  return metadata
}

function parsePdfInfo(infoOutput: string): Record<string, string> {
  const info: Record<string, string> = {}
  const lines = infoOutput.split("\n")

  for (const line of lines) {
    const colonIndex = line.indexOf(":")
    if (colonIndex > 0) {
      const key = line.substring(0, colonIndex).trim()
      const value = line.substring(colonIndex + 1).trim()
      if (key && value) {
        info[key] = value
      }
    }
  }

  return info
}
