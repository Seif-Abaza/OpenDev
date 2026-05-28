import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfunite = (inputPaths: string[], outputPath: string): Promise<PdfToolResult> =>
  runCommand("pdfunite", [...inputPaths, outputPath])
