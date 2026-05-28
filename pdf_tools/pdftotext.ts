import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdftotext = (
  inputPath: string,
  outputPath?: string,
  options?: { layout?: boolean; raw?: boolean; html?: boolean; table?: boolean; bbox?: boolean },
): Promise<PdfToolResult> => {
  const args: string[] = []
  if (options?.layout) args.push("-layout")
  if (options?.raw) args.push("-raw")
  if (options?.html) args.push("-html")
  if (options?.table) args.push("-table")
  if (options?.bbox) args.push("-bbox")
  args.push(inputPath)
  if (outputPath) args.push(outputPath)
  return runCommand("pdftotext", args)
}
