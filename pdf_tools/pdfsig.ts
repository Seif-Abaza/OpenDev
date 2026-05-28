import { runCommand } from "./utils"
import type { PdfToolResult } from "../config/types"

export const pdfsig = (inputPath: string): Promise<PdfToolResult> => runCommand("pdfsig", [inputPath])
