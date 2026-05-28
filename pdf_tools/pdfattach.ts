import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfattach = (inputPath: string, attachment: string, outputPath: string): Promise<PdfToolResult> =>
  runCommand("pdfattach", [inputPath, attachment, outputPath])
