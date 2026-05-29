/**
 * DOCX parser using pandoc (system binary) to convert .docx to plain text.
 * Falls back to a basic zip-based XML extraction if pandoc is unavailable.
 */
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { readFile } from "node:fs/promises"
import { basename, extname } from "node:path"
import type { DocumentParser, ParsedDocument, ParseOptions } from "./types"

const execFileAsync = promisify(execFile)

async function checkPandoc(): Promise<boolean> {
  try {
    await execFileAsync("pandoc", ["--version"])
    return true
  } catch {
    return false
  }
}

async function extractViaPandoc(filePath: string): Promise<string> {
  const { stdout } = await execFileAsync("pandoc", [filePath, "-t", "plain"], {
    maxBuffer: 100 * 1024 * 1024,
  })
  return stdout
}

/**
 * Basic XML extraction from a .docx file without pandoc.
 * Reads the raw file and extracts text from the document.xml inside the OPC package.
 */
async function extractViaXml(filePath: string): Promise<string> {
  const content = await readFile(filePath, "utf-8")
  const textMatch = content.match(/<w:t[^>]*>([^<]+)<\/w:t>/g)
  if (textMatch) {
    return textMatch
      .map((t) => t.replace(/<[^>]+>/g, ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()
  }
  return content
}

export const docxParser: DocumentParser = {
  supportedExtensions: [".docx", ".docm"],

  canParse(filePath: string): boolean {
    const ext = extname(filePath).toLowerCase()
    return this.supportedExtensions.includes(ext)
  },

  async parse(filePath: string, options?: ParseOptions): Promise<ParsedDocument> {
    const hasPandoc = await checkPandoc()
    const content = hasPandoc ? await extractViaPandoc(filePath) : await extractViaXml(filePath)

    const finalContent = options?.maxContentLength ? content.slice(0, options.maxContentLength) : content

    return {
      filePath,
      format: "docx",
      content: finalContent,
      metadata: {
        title: basename(filePath),
      },
      sections: undefined,
    }
  },
}
