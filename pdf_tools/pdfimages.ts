import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfimages = (inputPath: string, outputPrefix?: string): Promise<PdfToolResult> => {
  const args = outputPrefix ? ["-all", inputPath, outputPrefix] : ["-list", inputPath]
  return runCommand("pdfimages", args)
}
