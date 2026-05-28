import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdftohtml = (
  inputPath: string,
  outputPath?: string,
  options?: { xml?: boolean; hidden?: boolean; noframes?: boolean; fontsize?: number },
): Promise<PdfToolResult> => {
  const args: string[] = []
  if (options?.xml) args.push("-xml")
  if (options?.hidden) args.push("-hidden")
  if (options?.noframes) args.push("-noframes")
  if (options?.fontsize) args.push("-fontsize", String(options.fontsize))
  args.push(inputPath)
  if (outputPath) args.push(outputPath)
  return runCommand("pdftohtml", args)
}
