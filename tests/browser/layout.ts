import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export const checkReflow = async (page: Page) => {
  const clipped = await page.evaluate(() => {
    const targets =
      'header .button, main .button, input:not([hidden]), textarea, h1, main h2, label, [role=timer], .code, pre, .file-name, bdi, .file-actions, .file-row, .notice'
    return Array.from(document.querySelectorAll<HTMLElement>(targets)).flatMap((el) => {
      const box = el.getBoundingClientRect()
      if (!box.width) return []
      const fits =
        box.left >= 0 && box.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1
      return fits ? [] : [el.tagName + '.' + el.classList[0]]
    })
  })
  expect(clipped).toEqual([])
}

export const checkThemes = async (page: Page) => {
  const viewport = page.viewportSize()!
  await page.setViewportSize({ width: 320, height: 740 })
  const enlarged = await page.addStyleTag({ content: 'html { font-size: 200% }' })
  for (const theme of ['Light', 'Dark']) {
    const button = page.getByRole('button', { name: theme, exact: true })
    await button.press('Enter')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(button).toHaveCSS('outline-style', 'solid')
    await checkReflow(page)
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(report.violations.map((v) => v.id)).toEqual([])
  }
  await enlarged.evaluate((el) => {
    el.parentNode?.removeChild(el)
  })
  await page.setViewportSize(viewport)
}
