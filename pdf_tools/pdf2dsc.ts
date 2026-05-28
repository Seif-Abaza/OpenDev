import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdf2dsc = (inputPath: string): Promise<PdfToolResult> => runCommand("pdf2dsc", [inputPath])
