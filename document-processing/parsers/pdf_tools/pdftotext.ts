/**
 * Wrapper around the system `pdftotext` binary (part of poppler-utils).
 * Extracts raw text content from PDF files.
 */
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

export interface PdftotextOptions {
  /** Preserve layout (default: false) */
  layout?: boolean
  /** First page to extract (1-based) */
  firstPage?: number
  /** Last page to extract */
  lastPage?: number
  /** Encoding of the output */
  encoding?: string
}

export interface PdftotextResult {
  stdout: string
  stderr: string
  code: number | null
}

/**
 * Run pdftotext on the given PDF file.
 * Returns the extracted text content as a string.
 */
export async function pdftotext(
  filePath: string,
  outputPath?: string,
  options: PdftotextOptions = {},
): Promise<PdftotextResult> {
  const args: string[] = []

  if (options.layout) args.push("-layout")
  if (options.firstPage !== undefined) args.push("-f", String(options.firstPage))
  if (options.lastPage !== undefined) args.push("-l", String(options.lastPage))
  if (options.encoding) args.push("-enc", options.encoding)

  args.push(filePath)

  if (outputPath) {
    args.push(outputPath)
  } else {
    args.push("-") // stdout
  }

  try {
    const { stdout, stderr } = await execFileAsync("pdftotext", args, {
      maxBuffer: 100 * 1024 * 1024, // 100MB
    })
    return { stdout, stderr, code: 0 }
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && "stdout" in err && "stderr" in err) {
      const procErr = err as NodeJS.ErrnoException & { stdout: string; stderr: string }
      return { stdout: procErr.stdout, stderr: procErr.stderr, code: (procErr.code as unknown as number | null) ?? 1 }
    }
    throw err
  }
}
