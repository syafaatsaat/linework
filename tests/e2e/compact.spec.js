import { expect, test } from '@playwright/test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { open, sample, sheet } from './helpers.js'

// Just over one page in the regular layout; one page when compact.
const job = sample.committed.exp[0]
const long = {
  ...sample,
  committed: {
    ...sample.committed,
    exp: Array.from({ length: 4 }, (_, i) => ({
      ...job,
      company: `Company ${i + 1}`,
      responsibilities: Array.from({ length: 5 }, (_, j) => `Responsibility ${j + 1} described in enough words to wrap`).join('\n'),
    })),
  },
}

const pageCount = async (page) => Number((await page.locator('.page-count').textContent()).match(/of (\d+)/)[1])

const mm = (pt) => (pt / 72) * 25.4

// Page count and the text's margins (in mm) of a printed PDF: the
// leftmost text position and each page's gap above its first line.
async function pdfLayout(buffer) {
  const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise
  let left = Infinity
  const tops = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const p = await pdf.getPage(n)
    const height = p.getViewport({ scale: 1 }).height
    const items = (await p.getTextContent()).items.filter((i) => i.str.trim())
    left = Math.min(left, ...items.map((i) => i.transform[4]))
    // transform[5] is the baseline, from the bottom of the page.
    tops.push(mm(height - Math.max(...items.map((i) => i.transform[5] + i.height))))
  }
  return { pages: pdf.numPages, leftMm: mm(left), tops }
}

test('Compact layout fits more on a page, in the preview and the PDF', async ({ page }) => {
  await open(page, long)
  const toggle = page.getByLabel('Compact layout')
  await expect(toggle).not.toBeChecked()

  const regular = await pageCount(page)
  const regularPdf = await pdfLayout(await page.pdf({ preferCSSPageSize: true }))
  expect(regularPdf.pages).toBe(regular)
  expect(regularPdf.leftMm).toBeCloseTo(18, 0)

  await toggle.check()
  await expect(sheet(page)).toHaveClass(/cv--compact/)
  await expect(sheet(page)).toHaveCSS('font-size', '12px')
  expect(regular).toBe(2)
  await expect(page.locator('.page-count')).toHaveText('Page 1 of 1')

  // The printed PDF uses the compact margins and paginates like the preview.
  const compactPdf = await pdfLayout(await page.pdf({ preferCSSPageSize: true }))
  expect(compactPdf.leftMm).toBeCloseTo(14, 0)
  expect(compactPdf.pages).toBe(await pageCount(page))
})

test('Compact layout is saved with the CV and kept after a reload', async ({ page }) => {
  await open(page, sample)
  await page.getByLabel('Compact layout').check()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('linework:cv:v1')).compact)).toBe(true)

  await page.reload()
  await expect(page.getByLabel('Compact layout')).toBeChecked()
  await expect(sheet(page)).toHaveClass(/cv--compact/)
})

test('the project link sits on the title line, right-aligned', async ({ page }) => {
  await open(page, sample)
  const head = sheet(page).locator('.cv-item-head', { hasText: 'Linework' })
  await expect(head.locator('.cv-meta')).toHaveText('github.com/ada/linework')
  const title = await head.locator('.cv-item-title').boundingBox()
  const link = await head.locator('.cv-meta').boundingBox()
  const box = await head.boundingBox()
  expect(Math.abs(link.y - title.y)).toBeLessThan(4)
  expect(link.x + link.width).toBeCloseTo(box.x + box.width, 0)
})

// Chrome prints its own header and footer (date, title, URL, page numbers)
// in the page margins when there's room. page.pdf()'s header templates don't
// follow that rule, so check the rule that leaves no room: @page margin 0.
// (Chrome's --print-to-pdf, which does, printed "date · Linework · URL · 1/1"
// before and nothing after.)
test('printing leaves the browser no room for its header and footer', async ({ page }) => {
  await open(page, sample)
  const margins = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .flatMap((rule) => (rule instanceof CSSMediaRule && rule.conditionText === 'print' ? [...rule.cssRules] : [rule]))
      .filter((rule) => rule instanceof CSSPageRule)
      .map((rule) => rule.style.margin),
  )
  expect(margins.length).toBeGreaterThan(0)
  expect(new Set(margins)).toEqual(new Set(['0px']))
})

test('every PDF page keeps its margins and matches the preview, regular and compact', async ({ page }) => {
  const longer = { ...long, committed: { ...long.committed, exp: [...long.committed.exp, ...long.committed.exp] } }
  for (const compact of [false, true]) {
    await open(page, { ...longer, compact })
    const pages = await pageCount(page)
    expect(pages).toBeGreaterThan(1)

    const pdf = await pdfLayout(await page.pdf({ preferCSSPageSize: true }))
    expect(pdf.pages, `compact: ${compact}`).toBe(pages)

    // Margins come from padding on each page, so later pages keep them too.
    const [y, x] = compact ? [12, 14] : [16, 18]
    expect(pdf.leftMm).toBeCloseTo(x, 0)
    for (const top of pdf.tops) {
      expect(top).toBeGreaterThan(y - 1)
      expect(top).toBeLessThan(y + 5)
    }
  }
})
