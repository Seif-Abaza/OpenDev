import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdftops = (inputPath: string, outputPath?: string): Promise<PdfToolResult> => {
  const args = outputPath ? [inputPath, outputPath] : [inputPath]
  return runCommand("pdftops", args)
}
