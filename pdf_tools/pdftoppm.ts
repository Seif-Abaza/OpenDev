import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdftoppm = (
  inputPath: string,
  outputBase: string,
  format?: "png" | "jpeg" | "tiff",
): Promise<PdfToolResult> => {
  const args: string[] = []
  if (format) args.push(`-${format}`)
  args.push(inputPath, outputBase)
  return runCommand("pdftoppm", args)
}
