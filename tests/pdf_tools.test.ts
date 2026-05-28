import { describe, it, expect, mock, beforeEach } from "bun:test"
import { EventEmitter } from "node:events"

// Mock spawn before importing modules that use it
const mockSpawn = mock()
mock.module("node:child_process", () => ({
  spawn: mockSpawn,
}))

function createMockChild() {
  const emitter = new EventEmitter() as any
  const stdout = new EventEmitter() as any
  const stderr = new EventEmitter() as any
  stdout.readable = true
  stderr.readable = true
  emitter.stdout = stdout
  emitter.stderr = stderr
  return emitter
}

function emitSuccess(mockChild: any, stdout = "", stderr = "") {
  mockChild.stdout?.emit("data", Buffer.from(stdout))
  mockChild.stderr?.emit("data", Buffer.from(stderr))
  mockChild.emit("close", 0)
}

function emitError(mockChild: any, err: Error) {
  mockChild.emit("error", err)
}

beforeEach(() => {
  mockSpawn.mockReset()
  mockSpawn.mockReturnValue(createMockChild())
})

describe("runCommand", () => {
  it("resolves with stdout, stderr, and code on success", async () => {
    const { runCommand } = await import("../pdf_tools/utils")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = runCommand("pdfinfo", ["test.pdf"])
    emitSuccess(child, "output text", "warnings")
    const result = await promise
    expect(result.stdout).toBe("output text")
    expect(result.stderr).toBe("warnings")
    expect(result.code).toBe(0)
  })

  it("rejects on spawn error", async () => {
    const { runCommand } = await import("../pdf_tools/utils")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = runCommand("pdfinfo", ["test.pdf"])
    emitError(child, new Error("command not found"))
    expect(promise).rejects.toThrow("command not found")
  })

  it("resolves with non-zero exit code", async () => {
    const { runCommand } = await import("../pdf_tools/utils")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = runCommand("pdfinfo", ["nonexistent.pdf"])
    child.stderr?.emit("data", Buffer.from("Error: No such file"))
    child.emit("close", 1)
    const result = await promise
    expect(result.code).toBe(1)
    expect(result.stderr).toContain("Error")
  })

  it("passes stdio config correctly", async () => {
    const { runCommand } = await import("../pdf_tools/utils")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    runCommand("pdfinfo", ["test.pdf"])
    expect(mockSpawn).toHaveBeenCalledWith("pdfinfo", ["test.pdf"], { stdio: ["ignore", "pipe", "pipe"] })
  })
})

describe("pdf2dsc", () => {
  it("calls pdf2dsc with input path", async () => {
    const { pdf2dsc } = await import("../pdf_tools/pdf2dsc")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdf2dsc("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdf2dsc", ["doc.pdf"], expect.anything())
  })
})

describe("pdf2ps", () => {
  it("calls pdf2ps with input only", async () => {
    const { pdf2ps } = await import("../pdf_tools/pdf2ps")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdf2ps("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdf2ps", ["doc.pdf"], expect.anything())
  })

  it("calls pdf2ps with output path", async () => {
    const { pdf2ps } = await import("../pdf_tools/pdf2ps")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdf2ps("doc.pdf", "out.ps")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdf2ps", ["doc.pdf", "out.ps"], expect.anything())
  })
})

describe("pdfattach", () => {
  it("calls pdfattach with all three arguments", async () => {
    const { pdfattach } = await import("../pdf_tools/pdfattach")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfattach("doc.pdf", "attachment.txt", "output.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfattach", ["doc.pdf", "attachment.txt", "output.pdf"], expect.anything())
  })
})

describe("pdfdetach", () => {
  it("calls pdfdetach with input only", async () => {
    const { pdfdetach } = await import("../pdf_tools/pdfdetach")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfdetach("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfdetach", ["doc.pdf"], expect.anything())
  })

  it("calls pdfdetach with saveAll option", async () => {
    const { pdfdetach } = await import("../pdf_tools/pdfdetach")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfdetach("doc.pdf", { saveAll: true })
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfdetach", ["-saveall", "doc.pdf"], expect.anything())
  })

  it("calls pdfdetach with key and outputDir options", async () => {
    const { pdfdetach } = await import("../pdf_tools/pdfdetach")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfdetach("doc.pdf", { key: "file1", outputDir: "outdir" })
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith(
      "pdfdetach",
      ["-save", "file1", "-o", "outdir", "doc.pdf"],
      expect.anything(),
    )
  })
})

describe("pdffonts", () => {
  it("calls pdffonts with input path", async () => {
    const { pdffonts } = await import("../pdf_tools/pdffonts")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdffonts("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdffonts", ["doc.pdf"], expect.anything())
  })
})

describe("pdfimages", () => {
  it("calls pdfimages with input only (list mode)", async () => {
    const { pdfimages } = await import("../pdf_tools/pdfimages")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfimages("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfimages", ["-list", "doc.pdf"], expect.anything())
  })

  it("calls pdfimages with output prefix (extract all)", async () => {
    const { pdfimages } = await import("../pdf_tools/pdfimages")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfimages("doc.pdf", "img_prefix")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfimages", ["-all", "doc.pdf", "img_prefix"], expect.anything())
  })
})

describe("pdfinfo", () => {
  it("calls pdfinfo with input and returns metadata", async () => {
    const { pdfinfo } = await import("../pdf_tools/pdfinfo")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfinfo("doc.pdf")
    emitSuccess(child, "Title: Test\nPages: 5\n")
    const result = await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfinfo", ["doc.pdf"], expect.anything())
    expect(result.stdout).toContain("Title: Test")
  })
})

describe("pdfseparate", () => {
  it("calls pdfseparate with input and output pattern", async () => {
    const { pdfseparate } = await import("../pdf_tools/pdfseparate")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfseparate("doc.pdf", "page_%d.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfseparate", ["doc.pdf", "page_%d.pdf"], expect.anything())
  })
})

describe("pdfsig", () => {
  it("calls pdfsig with input path", async () => {
    const { pdfsig } = await import("../pdf_tools/pdfsig")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfsig("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfsig", ["doc.pdf"], expect.anything())
  })
})

describe("pdftocairo", () => {
  const formats = ["png", "jpeg", "pdf", "ps", "eps", "svg"] as const
  for (const fmt of formats) {
    it(`calls pdftocairo with format ${fmt}`, async () => {
      const { pdftocairo } = await import("../pdf_tools/pdftocairo")
      const child = createMockChild()
      mockSpawn.mockReturnValue(child)
      const promise = pdftocairo("doc.pdf", fmt)
      emitSuccess(child)
      await promise
      expect(mockSpawn).toHaveBeenCalledWith("pdftocairo", [`-${fmt}`, "doc.pdf"], expect.anything())
    })
  }

  it("calls pdftocairo with output path", async () => {
    const { pdftocairo } = await import("../pdf_tools/pdftocairo")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftocairo("doc.pdf", "png", "output.png")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftocairo", ["-png", "doc.pdf", "output.png"], expect.anything())
  })
})

describe("pdftohtml", () => {
  it("calls pdftohtml with input only", async () => {
    const { pdftohtml } = await import("../pdf_tools/pdftohtml")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftohtml("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftohtml", ["doc.pdf"], expect.anything())
  })

  it("calls pdftohtml with xml and noframes options", async () => {
    const { pdftohtml } = await import("../pdf_tools/pdftohtml")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftohtml("doc.pdf", undefined, { xml: true, noframes: true })
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftohtml", ["-xml", "-noframes", "doc.pdf"], expect.anything())
  })
})

describe("pdftoppm", () => {
  it("calls pdftoppm with input and output base", async () => {
    const { pdftoppm } = await import("../pdf_tools/pdftoppm")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftoppm("doc.pdf", "prefix")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftoppm", ["doc.pdf", "prefix"], expect.anything())
  })

  it("calls pdftoppm with png format", async () => {
    const { pdftoppm } = await import("../pdf_tools/pdftoppm")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftoppm("doc.pdf", "prefix", "png")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftoppm", ["-png", "doc.pdf", "prefix"], expect.anything())
  })
})

describe("pdftops", () => {
  it("calls pdftops with input only", async () => {
    const { pdftops } = await import("../pdf_tools/pdftops")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftops("doc.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftops", ["doc.pdf"], expect.anything())
  })

  it("calls pdftops with output path", async () => {
    const { pdftops } = await import("../pdf_tools/pdftops")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftops("doc.pdf", "out.ps")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftops", ["doc.pdf", "out.ps"], expect.anything())
  })
})

describe("pdftotext", () => {
  it("calls pdftotext with input only", async () => {
    const { pdftotext } = await import("../pdf_tools/pdftotext")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftotext("doc.pdf")
    emitSuccess(child, "extracted text")
    const result = await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftotext", ["doc.pdf"], expect.anything())
    expect(result.stdout).toBe("extracted text")
  })

  it("calls pdftotext with output path", async () => {
    const { pdftotext } = await import("../pdf_tools/pdftotext")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftotext("doc.pdf", "output.txt")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftotext", ["doc.pdf", "output.txt"], expect.anything())
  })

  it("calls pdftotext with layout option", async () => {
    const { pdftotext } = await import("../pdf_tools/pdftotext")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdftotext("doc.pdf", undefined, { layout: true })
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdftotext", ["-layout", "doc.pdf"], expect.anything())
  })
})

describe("pdfunite", () => {
  it("calls pdfunite with input array and output", async () => {
    const { pdfunite } = await import("../pdf_tools/pdfunite")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = pdfunite(["a.pdf", "b.pdf"], "merged.pdf")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("pdfunite", ["a.pdf", "b.pdf", "merged.pdf"], expect.anything())
  })
})

describe("tesseract", () => {
  it("calls tesseract with input and output base", async () => {
    const { tesseract } = await import("../pdf_tools/tesseract")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = tesseract("doc.pdf", "output")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("tesseract", ["doc.pdf", "output"], expect.anything())
  })

  it("calls tesseract with language option", async () => {
    const { tesseract } = await import("../pdf_tools/tesseract")
    const child = createMockChild()
    mockSpawn.mockReturnValue(child)
    const promise = tesseract("doc.pdf", "output", "ara")
    emitSuccess(child)
    await promise
    expect(mockSpawn).toHaveBeenCalledWith("tesseract", ["doc.pdf", "output", "-l", "ara"], expect.anything())
  })
})
