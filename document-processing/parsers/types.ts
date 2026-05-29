/**
 * Document parsing types for the document processing pipeline
 */

export interface ParsedDocument {
  /** Original file path */
  filePath: string
  /** Document format (pdf, md, docx, html, txt) */
  format: string
  /** Extracted text content */
  content: string
  /** Document metadata */
  metadata: DocumentMetadata
  /** Parsed sections/chunks if available */
  sections?: DocumentSection[]
}

export interface DocumentMetadata {
  /** Document title */
  title?: string
  /** Author */
  author?: string
  /** Creation date */
  createdAt?: Date
  /** Last modified date */
  modifiedAt?: Date
  /** File size in bytes */
  fileSize?: number
  /** Page count for PDFs */
  pageCount?: number
  /** Additional format-specific metadata */
  custom?: Record<string, unknown>
}

export interface DocumentSection {
  /** Section heading */
  heading?: string
  /** Section level (1-6 for headings) */
  level?: number
  /** Section content */
  content: string
  /** Section index */
  index: number
}

export interface ParseOptions {
  /** Extract metadata */
  extractMetadata?: boolean
  /** Parse sections/headings */
  parseSections?: boolean
  /** Maximum content length (characters) */
  maxContentLength?: number
  /** Encoding for text files */
  encoding?: BufferEncoding
}

export interface DocumentParser {
  /** Parse a document and return extracted content */
  parse(filePath: string, options?: ParseOptions): Promise<ParsedDocument>
  /** Check if this parser can handle the given file */
  canParse(filePath: string): boolean
  /** Supported file extensions */
  supportedExtensions: string[]
}
