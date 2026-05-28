import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const tesseract = (inputPath: string, outputBase: string, lang?: string): Promise<PdfToolResult> => {
  const args: string[] = [inputPath, outputBase]
  if (lang) args.push("-l", lang)
  return runCommand("tesseract", args)
}
