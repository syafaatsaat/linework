import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { full } from '../fixtures.js'
import { headings, open, sample, sheet } from './helpers.js'

// Text of each page as an ATS would extract it (one string per page).
async function pdfText(buffer) {
  const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent()
    pages.push(content.items.map((item) => item.str + (item.hasEOL ? '\n' : '')).join(''))
  }
  return pages
}

async function importFile(page, file) {
  await page.locator('input[type=file]').setInputFiles(file)
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  return dialog
}

test.beforeEach(async ({ page }) => {
  await open(page, sample)
})

test('PDF prints the CV only, as real text with standard headings', async ({ page }) => {
  // page.pdf() renders with print media, like the browser's Save as PDF.
  const buffer = await page.pdf({ preferCSSPageSize: true })
  const pages = await pdfText(buffer)
  expect(pages).toHaveLength(1)
  const text = pages[0]

  for (const heading of ['Summary', 'Skills', 'Work Experience', 'Education', 'Projects']) {
    expect(text).toContain(heading)
  }
  expect(text).toContain('ada@example.com | +65 8123 4567 | Singapore')
  expect(text).toContain('Mar 2021 – Present')
  // No app UI, and headings aren't letter-spaced.
  expect(text).not.toMatch(/Export PDF|Parser view|Drag tabs|210 mm/)
  expect(text).not.toMatch(/E D U C A T I O N/)
})

test('PDF export suggests First_Last_CV as the file name', async ({ page }) => {
  await page.evaluate(() => {
    window.print = () => {
      window.__printedTitle = document.title
    }
  })
  await page.getByRole('button', { name: 'Export PDF' }).click()
  expect(await page.evaluate(() => window.__printedTitle)).toBe('Ada_Tan_CV')
})

test('a printed PDF imports back into the same sections', async ({ page }) => {
  const buffer = await page.pdf({ preferCSSPageSize: true })
  await open(page)

  const dialog = await importFile(page, { name: 'Ada_Tan_CV.pdf', mimeType: 'application/pdf', buffer })
  await expect(dialog).toContainText('General: Ada Tan · ada@example.com · +65 8123 4567')
  await expect(dialog).toContainText('Work Experience: 2 entries')
  await dialog.getByRole('button', { name: 'Import' }).click()

  await expect.poll(() => headings(page)).toEqual(['Summary', 'Skills', 'Work Experience', 'Education', 'Projects'])
  await expect(sheet(page).locator('.cv-item-title').first()).toHaveText('Senior Frontend Engineer')
})

test('a PDF with every section imports back into the same sections', async ({ page }) => {
  await open(page, full)
  const buffer = await page.pdf({ preferCSSPageSize: true })
  await open(page)

  const dialog = await importFile(page, { name: 'Ada_Tan_CV.pdf', mimeType: 'application/pdf', buffer })
  await expect(dialog).not.toContainText('Skipped')
  await dialog.getByRole('button', { name: 'Import' }).click()

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('linework:cv:v1')))
  expect(saved.order).toEqual(full.order)
  expect(saved.committed.volunteer).toEqual(full.committed.volunteer)
  expect(saved.committed.awards).toEqual(full.committed.awards)
  expect(saved.committed.publications).toEqual([{ ...full.committed.publications[0], link: 'example.com/tokens' }])
})

test('DOCX downloads as First_Last_CV.docx and imports back exactly', async ({ page }) => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'DOCX' }).click()])
  expect(download.suggestedFilename()).toBe('Ada_Tan_CV.docx')
  const buffer = await readFile(await download.path())

  await open(page)
  const dialog = await importFile(page, { name: download.suggestedFilename(), mimeType: 'application/octet-stream', buffer })
  await expect(dialog).toContainText('This is a Linework export, so everything comes back exactly.')
  await dialog.getByRole('button', { name: 'Import' }).click()

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('linework:cv:v1')))
  expect(saved.order).toEqual(sample.order)
  expect(saved.committed).toEqual(sample.committed)
  expect(saved.review).toEqual([])
})

test('import rejects unsupported files with a message', async ({ page }) => {
  const dialog = await importFile(page, { name: 'cv.doc', mimeType: 'application/msword', buffer: Buffer.from('x') })
  await expect(dialog).toContainText('Old Word (.doc) files can’t be read.')
})

// A one-page PDF with no text layer (a filled shape only), like a scan or a
// "Microsoft Print to PDF" print, which draws every glyph as a shape.
function shapesOnlyPdf(producer) {
  const content = '0 0 0 rg 72 700 200 20 re f'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    `<< /Producer (${producer}) >>`,
  ]
  let pdf = '%PDF-1.7\n'
  const offsets = objects.map((body, i) => {
    const offset = pdf.length
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
    return offset
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}

test('import explains a PDF with no text, naming Microsoft Print to PDF when it made the file', async ({ page }) => {
  const pdf = (producer) => ({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: shapesOnlyPdf(producer) })

  let dialog = await importFile(page, pdf('Microsoft: Print To PDF'))
  await expect(dialog).toContainText('made with Microsoft Print to PDF')
  await expect(dialog).toContainText('choose “Save as PDF”')
  await dialog.getByRole('button').first().click()
  await expect(dialog).toBeHidden()

  dialog = await importFile(page, pdf('Some Scanner'))
  await expect(dialog).toContainText('No text found in that PDF. It may be a scanned image')
})
