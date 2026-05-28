import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfseparate = (inputPath: string, outputPattern: string): Promise<PdfToolResult> =>
  runCommand("pdfseparate", [inputPath, outputPattern])
