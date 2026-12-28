import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { headings, open, sample, tab } from './helpers.js'

const custom = 'Projects (done using Claude Code)'
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('linework:cv:v1')))

async function importFile(page, name, buffer) {
  await open(page)
  await page.locator('input[type=file]').setInputFiles({ name, mimeType: '', buffer })
  await page.getByRole('alertdialog').getByRole('button', { name: 'Import' }).click()
}

test('a section heading can be edited, and shows once submitted', async ({ page }) => {
  await open(page, sample)
  await tab(page, 'Projects').click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  // Edit still starts in the first entry, not the heading.
  await expect(page.getByLabel('Project name')).toBeFocused()

  const field = page.getByLabel('Heading on CV')
  await expect(field).toHaveValue('Projects')
  await field.fill('Things I built')
  await expect(page.getByText('An ATS may not recognise this heading.')).toBeVisible()
  await field.fill(custom)
  await expect(page.getByText('An ATS may not recognise this heading.')).toBeHidden()
  expect(await headings(page)).toContain('Projects')

  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect.poll(() => headings(page)).toEqual(['Summary', 'Skills', 'Work Experience', 'Education', custom])
  await page.reload()
  await expect.poll(() => headings(page)).toContain(custom)
})

test('General has no heading field', async ({ page }) => {
  await open(page)
  await expect(page.getByLabel('Full name')).toBeVisible()
  await expect(page.getByLabel('Heading on CV')).toHaveCount(0)
})

for (const compact of [false, true]) {
  test(`a custom heading survives a PDF round trip (compact: ${compact})`, async ({ page }) => {
    await open(page, { ...sample, compact, headings: { projects: custom } })
    const buffer = await page.pdf({ preferCSSPageSize: true })
    await importFile(page, 'cv.pdf', buffer)
    await expect.poll(() => headings(page)).toContain(custom)
    const cv = await saved(page)
    expect(cv.committed.projects).toHaveLength(1)
    expect(cv.committed.edu).toEqual(sample.committed.edu)
  })
}

test('a custom heading survives a DOCX round trip', async ({ page }) => {
  await open(page, { ...sample, headings: { projects: 'Things I built' } })
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'DOCX' }).click()])
  await importFile(page, 'cv.docx', await readFile(await download.path()))
  await expect.poll(() => headings(page)).toContain('Things I built')
})
