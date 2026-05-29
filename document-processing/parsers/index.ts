import type { DocumentParser, ParsedDocument, ParseOptions } from "./types"
import { mdParser } from "./md-parser"
import { htmlParser } from "./html-parser"
import { txtParser } from "./txt-parser"
import { pdfParser } from "./pdf-parser"
import { docxParser } from "./docx-parser"

const parsers: DocumentParser[] = [mdParser, htmlParser, txtParser, pdfParser, docxParser]

function findParser(filePath: string): DocumentParser | undefined {
  return parsers.find((p) => p.canParse(filePath))
}

export async function parseDocument(filePath: string, options?: ParseOptions): Promise<ParsedDocument> {
  const parser = findParser(filePath)
  if (!parser) {
    const ext = filePath.split(".").pop() ?? "unknown"
    throw new Error(`No parser available for .${ext} files`)
  }
  return parser.parse(filePath, options)
}

export function getSupportedExtensions(): string[] {
  return parsers.flatMap((p) => p.supportedExtensions)
}

export { type DocumentParser, type ParsedDocument, type ParseOptions } from "./types"
export { mdParser } from "./md-parser"
export { htmlParser } from "./html-parser"
export { txtParser } from "./txt-parser"
export { pdfParser } from "./pdf-parser"
export { docxParser } from "./docx-parser"
