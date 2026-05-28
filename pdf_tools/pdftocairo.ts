import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export type CairoFormat = "png" | "jpeg" | "pdf" | "ps" | "eps" | "svg"

export const pdftocairo = (inputPath: string, format: CairoFormat, outputPath?: string): Promise<PdfToolResult> => {
  const args = [`-${format}`, inputPath]
  if (outputPath) args.push(outputPath)
  return runCommand("pdftocairo", args)
}
