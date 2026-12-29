import { expect, test } from '@playwright/test'
import { open, sample, tab } from './helpers.js'

const top = (locator) => locator.evaluate((el) => Math.round(el.getBoundingClientRect().top))
const bottom = (locator) => locator.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))

test('the editor uses the width beside the preview, and nothing is cut off', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, sample)
  expect((await page.locator('.editor').boundingBox()).width).toBe(680)
  // Both columns still fit side by side at the narrowest desktop width.
  await page.setViewportSize({ width: 1096, height: 900 })
  const editor = await page.locator('.editor').boundingBox()
  const stage = await page.locator('.stage').boundingBox()
  expect(stage.x).toBeGreaterThan(editor.x + editor.width)
})

test('the preview stays in view beside a long form, and all of it can be reached', async ({ page }) => {
  const exp = Array.from({ length: 6 }, () => sample.committed.exp[0])
  await open(page, { ...sample, committed: { ...sample.committed, exp } })
  await tab(page, 'Experience').click()
  await page.locator('.panel').getByRole('button', { name: 'Edit' }).click()
  const stage = page.locator('.stage')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.mouse.move(300, 500)

  // Down: its bottom comes into view and stays there.
  await page.mouse.wheel(0, 1000)
  await expect.poll(() => bottom(stage)).toBe(900 - 16)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(1300)
  expect(await bottom(stage)).toBe(900 - 16)

  // Up: it moves with the page until its top shows, then stays.
  await page.mouse.wheel(0, -600)
  await expect.poll(() => top(stage)).toBe(16)
  await page.mouse.wheel(0, -100)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(600)
  expect(await top(stage)).toBe(16)

  // A short section next: no leftover gap above the preview.
  await tab(page, 'Skills').click()
  await expect.poll(() => page.locator('.stage-spacer').evaluate((el) => el.offsetHeight)).toBe(0)
})
