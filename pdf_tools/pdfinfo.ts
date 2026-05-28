import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfinfo = (inputPath: string): Promise<PdfToolResult> => runCommand("pdfinfo", [inputPath])
