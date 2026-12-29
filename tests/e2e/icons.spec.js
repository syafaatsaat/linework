import { expect, test } from '@playwright/test'

test('the home-screen icons and manifest are linked and served', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await page.request.get(href)).json()
  for (const src of ['/apple-touch-icon.png', ...manifest.icons.map((icon) => icon.src)]) {
    const response = await page.request.get(src)
    expect(response.headers()['content-type'], src).toBe('image/png')
  }
})
