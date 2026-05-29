/**
 * Wrapper around the system `pdfinfo` binary (part of poppler-utils).
 * Extracts metadata from PDF files (title, author, page count, etc.).
 */
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

export interface PdfinfoOptions {
  /** Encoding of the output */
  encoding?: string
}

export interface PdfinfoResult {
  stdout: string
  stderr: string
  code: number | null
}

/**
 * Run pdfinfo on the given PDF file.
 * Returns metadata information as a raw string (key: value lines).
 */
export async function pdfinfo(filePath: string, _options: PdfinfoOptions = {}): Promise<PdfinfoResult> {
  const args = [filePath]

  try {
    const { stdout, stderr } = await execFileAsync("pdfinfo", args, {
      maxBuffer: 10 * 1024 * 1024, // 10MB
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
