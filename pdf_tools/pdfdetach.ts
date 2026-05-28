import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfdetach = (
  inputPath: string,
  options?: { key?: string; outputDir?: string; saveAll?: boolean },
): Promise<PdfToolResult> => {
  const args: string[] = []
  if (options?.saveAll) args.push("-saveall")
  if (options?.key) args.push("-save", options.key)
  if (options?.outputDir) args.push("-o", options.outputDir)
  args.push(inputPath)
  return runCommand("pdfdetach", args)
}
