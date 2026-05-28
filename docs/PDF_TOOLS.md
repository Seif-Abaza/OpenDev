# PDF Tools

A programmatic TypeScript wrapper around [Poppler](https://poppler.freedesktop.org/) and [Tesseract](https://github.com/tesseract-ocr/tesseract) CLI tools. Each tool exposes a typed async function that spawns the corresponding CLI binary, captures stdout/stderr, and returns a `PdfToolResult`.

## API

All functions return `Promise<PdfToolResult>`:

```ts
interface PdfToolResult {
  stdout: string
  stderr: string
  code: number // exit code (0 = success)
}
```

Internal I/O is handled by `runCommand()` in `utils.ts` — a thin `child_process.spawn` wrapper with `stdio: ["ignore", "pipe", "pipe"]`.

---

## Tool Reference

### pdf2dsc

Convert a PDF to a DSC (PostScript page description) file.

```ts
pdf2dsc(inputPath: string): Promise<PdfToolResult>
```

| Argument    | Description     |
| ----------- | --------------- |
| `inputPath` | Source PDF file |

CLI: `pdf2dsc <inputPath>`

---

### pdf2ps

Convert PDF to PostScript (PS).

```ts
pdf2ps(inputPath: string, outputPath?: string): Promise<PdfToolResult>
```

| Argument     | Description             |
| ------------ | ----------------------- |
| `inputPath`  | Source PDF file         |
| `outputPath` | Optional output PS file |

CLI: `pdf2ps [inputPath] [outputPath]`

---

### pdfattach

Attach a file to a PDF document.

```ts
pdfattach(inputPath: string, attachment: string, outputPath: string): Promise<PdfToolResult>
```

| Argument     | Description                   |
| ------------ | ----------------------------- |
| `inputPath`  | Source PDF file               |
| `attachment` | Path to the file to attach    |
| `outputPath` | Output PDF with embedded file |

CLI: `pdfattach <inputPath> <attachment> <outputPath>`

---

### pdfdetach

List or extract embedded files from a PDF.

```ts
pdfdetach(
  inputPath: string,
  options?: {
    key?: string       // Extract specific embedded file by name
    outputDir?: string // Output directory for extracted files
    saveAll?: boolean  // Extract all embedded files
  },
): Promise<PdfToolResult>
```

CLI:

- `pdfdetach <inputPath>` — list embedded files
- `pdfdetach -saveall <inputPath>` — extract all
- `pdfdetach -save <key> -o <outputDir> <inputPath>` — extract by name

| Option      | CLI flag         |
| ----------- | ---------------- |
| `saveAll`   | `-saveall`       |
| `key`       | `-save <key>`    |
| `outputDir` | `-o <outputDir>` |

---

### pdffonts

List fonts used in a PDF.

```ts
pdffonts(inputPath: string): Promise<PdfToolResult>
```

| Argument    | Description     |
| ----------- | --------------- |
| `inputPath` | Source PDF file |

CLI: `pdffonts <inputPath>`

Output is a table with columns: name, type, encoding, emb, sub, uni, object ID.

---

### pdfimages

List or extract images from a PDF.

```ts
pdfimages(inputPath: string, outputPrefix?: string): Promise<PdfToolResult>
```

| Argument       | Description                                             |
| -------------- | ------------------------------------------------------- |
| `inputPath`    | Source PDF file                                         |
| `outputPrefix` | When provided, extracts all images; when omitted, lists |

CLI:

- `pdfimages -list <inputPath>` — list images only (no `outputPrefix`)
- `pdfimages -all <inputPath> <outputPrefix>` — extract all images

---

### pdfinfo

Retrieve PDF metadata (title, author, pages, page size, etc.).

```ts
pdfinfo(inputPath: string): Promise<PdfToolResult>
```

| Argument    | Description     |
| ----------- | --------------- |
| `inputPath` | Source PDF file |

CLI: `pdfinfo <inputPath>`

---

### pdfseparate

Split a PDF into single-page PDF files.

```ts
pdfseparate(inputPath: string, outputPattern: string): Promise<PdfToolResult>
```

| Argument        | Description                              |
| --------------- | ---------------------------------------- |
| `inputPath`     | Source PDF file                          |
| `outputPattern` | Output path pattern (e.g. `page_%d.pdf`) |

CLI: `pdfseparate <inputPath> <outputPattern>`

---

### pdfsig

Display digital signature information for a PDF.

```ts
pdfsig(inputPath: string): Promise<PdfToolResult>
```

| Argument    | Description     |
| ----------- | --------------- |
| `inputPath` | Source PDF file |

CLI: `pdfsig <inputPath>`

---

### pdftocairo

Convert PDF to images or other formats via Cairo.

```ts
type CairoFormat = "png" | "jpeg" | "pdf" | "ps" | "eps" | "svg"

pdftocairo(inputPath: string, format: CairoFormat, outputPath?: string): Promise<PdfToolResult>
```

| Argument     | Description               |
| ------------ | ------------------------- |
| `inputPath`  | Source PDF file           |
| `format`     | Output format string      |
| `outputPath` | Optional output file path |

CLI: `pdftocairo -<format> <inputPath> [outputPath]`

---

### pdftohtml

Convert PDF to HTML (with optional XML output).

```ts
pdftohtml(
  inputPath: string,
  outputPath?: string,
  options?: {
    xml?: boolean        // XML output (default: HTML)
    hidden?: boolean     // Include hidden text
    noframes?: boolean   // Single page, no frames
    fontsize?: number    // Override font size
  },
): Promise<PdfToolResult>
```

CLI: `pdftohtml [-xml] [-hidden] [-noframes] [-fontsize <n>] <inputPath> [outputPath]`

---

### pdftoppm

Convert PDF pages to images (PNG, JPEG, or TIFF).

```ts
type PpmFormat = "png" | "jpeg" | "tiff"

pdftoppm(inputPath: string, outputBase: string, format?: PpmFormat): Promise<PdfToolResult>
```

| Argument     | Description                              |
| ------------ | ---------------------------------------- |
| `inputPath`  | Source PDF file                          |
| `outputBase` | Output filename prefix                   |
| `format`     | Output format (default: poppler default) |

CLI: `pdftoppm [-png|-jpeg|-tiff] <inputPath> <outputBase>`

---

### pdftops

Convert PDF to PostScript.

```ts
pdftops(inputPath: string, outputPath?: string): Promise<PdfToolResult>
```

| Argument     | Description             |
| ------------ | ----------------------- |
| `inputPath`  | Source PDF file         |
| `outputPath` | Optional output PS file |

CLI: `pdftops <inputPath> [outputPath]`

---

### pdftotext

Extract plain text from a PDF (with optional layout preservation).

```ts
pdftotext(
  inputPath: string,
  outputPath?: string,
  options?: {
    layout?: boolean    // Keep original layout
    raw?: boolean       // Keep raw text
    html?: boolean      // HTML output
    table?: boolean     // Table-mode output
    bbox?: boolean      // Include bounding boxes
  },
): Promise<PdfToolResult>
```

CLI: `pdftotext [-layout] [-raw] [-html] [-table] [-bbox] <inputPath> [outputPath]`

---

### pdfunite

Merge multiple PDFs into a single document.

```ts
pdfunite(inputPaths: string[], outputPath: string): Promise<PdfToolResult>
```

| Argument     | Description               |
| ------------ | ------------------------- |
| `inputPaths` | Array of source PDF files |
| `outputPath` | Output merged PDF file    |

CLI: `pdfunite <inputPaths...> <outputPath>`

---

### tesseract

Run OCR on an image or PDF using Tesseract.

```ts
tesseract(inputPath: string, outputBase: string, lang?: string): Promise<PdfToolResult>
```

| Argument     | Description                              |
| ------------ | ---------------------------------------- |
| `inputPath`  | Input image or PDF file                  |
| `outputBase` | Output filename base (no extension)      |
| `lang`       | Language(s), e.g. `"eng"` or `"eng+ara"` |

CLI: `tesseract <inputPath> <outputBase> [-l <lang>]`

---

## `runCommand` — Low-level utility

```ts
runCommand(command: string, args: string[]): Promise<PdfToolResult>
```

Used internally by all tools. Wraps `child_process.spawn` with:

- `stdin: "ignore"`, `stdout: "pipe"`, `stderr: "pipe"`
- Collects all stdout/stderr as UTF-8 strings
- Resolves on process exit (with exit `code`), rejects on spawn error

---

## Usage Examples

```ts
import { pdfinfo, pdftotext, pdfunite } from "../pdf_tools"

// Get metadata
const info = await pdfinfo("document.pdf")
console.log(info.stdout) // "Title: ...\nPages: ...\n"

// Extract text with layout
const text = await pdftotext("document.pdf", undefined, { layout: true })

// Merge PDFs
const merged = await pdfunite(["part1.pdf", "part2.pdf"], "combined.pdf")
```

## Dependencies

All tools require the corresponding CLI binaries to be installed on the system:

- **Poppler utils** (most tools): `pdfinfo`, `pdftotext`, `pdftoppm`, `pdfimages`, `pdffonts`, `pdfseparate`, `pdfunite`, `pdfdetach`, `pdfsig`, `pdftocairo`, `pdftohtml`, `pdftops`, `pdf2dsc`, `pdf2ps`, `pdfattach`
- **Tesseract**: `tesseract` (for OCR)

### Installing

```bash
# macOS
brew install poppler tesseract

# Ubuntu/Debian
sudo apt-get install poppler-utils tesseract-ocr

# Arch Linux
sudo pacman -S poppler tesseract
```

## Tests

```bash
# From repo root
bun test tests/pdf_tools.test.ts
```

Tests use mocked `child_process.spawn`, so no CLI binaries are required to run them.
