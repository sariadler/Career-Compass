import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const standardFontDataUrl = pathToFileURL(
  `${path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')}${path.sep}`,
).href

const MAX_BYTES = 4 * 1024 * 1024
const MAX_TEXT = 20000

function textOf(value) {
  return String(value || '').replace(/\u0000/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
}

export async function extractUpload(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    return { error: 'invalid_file' }
  }
  if (buffer.length > MAX_BYTES) return { error: 'file_too_large' }
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') {
    try {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
      const document = await pdfjs.getDocument({
        data: new Uint8Array(buffer),
        standardFontDataUrl,
        useSystemFonts: true,
        isEvalSupported: false,
        disableFontFace: true,
        useWorkerFetch: false,
        isOffscreenCanvasSupported: false,
      }).promise
      const pages = []
      const limit = Math.min(document.numPages, 12)
      for (let number = 1; number <= limit; number += 1) {
        const page = await document.getPage(number)
        const content = await page.getTextContent()
        pages.push(content.items.map((item) => item.str || '').join(' '))
      }
      const text = textOf(pages.join('\n'))
      return text ? { text, format: 'pdf' } : { error: 'empty_file' }
    } catch {
      return { error: 'unreadable_file' }
    }
  }
  if (buffer[0] === 0x50 && buffer[1] === 0x4b) {
    try {
      const mammoth = await import('mammoth')
      const result = await mammoth.extractRawText({ buffer })
      const text = textOf(result && result.value)
      return text ? { text, format: 'docx' } : { error: 'empty_file' }
    } catch {
      return { error: 'unreadable_file' }
    }
  }
  return { error: 'unsupported_file' }
}
