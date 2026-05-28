import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdffonts = (inputPath: string): Promise<PdfToolResult> => runCommand("pdffonts", [inputPath])
