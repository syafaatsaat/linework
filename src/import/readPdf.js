import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { pdfItemsToLines } from './pdfLines.js'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

// PDF.js is large, so this module is only loaded when someone imports a PDF.
// Returns { lines, producer }: the producer (the app that wrote the PDF) lets
// readCvFile explain a PDF with no text layer.
export async function readPdf(buffer) {
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer) })
  const doc = await task.promise
  try {
    const pages = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const [{ items }, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()])
      const links = annotations
        .filter((a) => a.subtype === 'Link' && (a.url || a.unsafeUrl))
        .map((a) => ({ url: a.url || a.unsafeUrl, rect: a.rect }))
      pages.push({ items, links })
    }
    const { info } = await doc.getMetadata().catch(() => ({}))
    return { lines: pdfItemsToLines(pages), producer: info?.Producer ?? '' }
  } finally {
    task.destroy()
  }
}
