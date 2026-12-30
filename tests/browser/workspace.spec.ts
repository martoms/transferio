import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('A11Y-005 | enlarged touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 740 } })
  test('each control remains inside the viewport with doubled text', async ({ page }) => {
    await page.goto('/')
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    for (const name of ['How it works', 'System', 'Light', 'Dark']) {
      await page.keyboard.press('Tab')
      const button = page.getByRole('button', { name })
      await expect(button).toBeFocused()
      const rect = await button.boundingBox()
      expect(rect!.x).toBeGreaterThanOrEqual(0)
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(320)
    }
  })
})

test('A11Y-003 to A11Y-005 | appearance, keyboard focus and narrow layout', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')
  const background = () =>
    page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)
  const system = page.getByRole('button', { name: 'System' })
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg')
  await expect(system).toHaveAttribute('aria-pressed', 'true')
  const dark = await background()
  await page.keyboard.press('Tab')
  const help = page.getByRole('button', { name: 'How it works' })
  await expect(help).toBeFocused()
  await expect(help).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
  for (const theme of ['Light', 'Dark']) {
    await page.getByRole('button', { name: theme }).click()
    await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark' })
    await page.reload()
    await expect(page.getByRole('button', { name: theme })).toHaveAttribute('aria-pressed', 'true')
    expect((await background()) === dark).toBe(theme === 'Dark')
    for (const width of [320, 375, 768, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true
      )
    }
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(audit.violations.map((v) => v.id)).toEqual([])
  }
  await system.click()
  await expect.poll(background).not.toBe(dark)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(background).toBe(dark)
})

test('source link stays outside the transfer flow and is keyboard accessible', async ({
  page,
  context,
}) => {
  await page.goto('/')
  const url = 'https://github.com/martoms/transferio'
  const link = page.getByRole('contentinfo').getByRole('link', { name: /Source on GitHub/ })
  await expect(link).toHaveAttribute('href', url)
  await expect(link.locator('svg[aria-hidden="true"]')).toBeVisible()
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    const box = await link.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width)
  }
  // Tab backwards from the document start to reach its last control.
  await page.keyboard.press('Shift+Tab')
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS('outline-style', 'solid')
  // Keep this regression offline; GitHub is contacted only on activation.
  await context.route(url, (route) => route.fulfill({ body: 'Source repository' }))
  const opened = context.waitForEvent('page')
  const originalURL = page.url()
  await page.keyboard.press('Enter')
  const repository = await opened
  await expect(repository).toHaveURL(url)
  expect(await repository.evaluate(() => window.opener === null && document.referrer === '')).toBe(
    true
  )
  await expect(page).toHaveURL(originalURL)
})
