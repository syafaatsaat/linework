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

// Page count and the leftmost text position (in mm) of a printed PDF.
async function pdfLayout(buffer) {
  const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise
  const content = await (await pdf.getPage(1)).getTextContent()
  const left = Math.min(...content.items.filter((i) => i.str.trim()).map((i) => i.transform[4]))
  return { pages: pdf.numPages, leftMm: (left / 72) * 25.4 }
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
