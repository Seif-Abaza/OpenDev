import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdf2ps = (inputPath: string, outputPath?: string): Promise<PdfToolResult> => {
  const args = outputPath ? [inputPath, outputPath] : [inputPath]
  return runCommand("pdf2ps", args)
}
