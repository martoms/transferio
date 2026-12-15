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
  // Hold any button fades near the midpoint of CSS ease. A fast theme
  // change can leave low-contrast colors between two accessible palettes.
  const listener = await page.evaluateHandle(() => {
    const controller = new AbortController()
    document.addEventListener(
      'transitionrun',
      (event) => {
        if (!(event.target instanceof HTMLElement) || !event.target.matches('.button')) return
        for (const animation of event.target.getAnimations()) {
          if (
            !(animation instanceof CSSTransition) ||
            !['background-color', 'color'].includes(animation.transitionProperty)
          )
            continue
          animation.pause()
          animation.currentTime = Number(animation.effect?.getTiming().duration) * 0.3
        }
      },
      { signal: controller.signal }
    )
    return controller
  })
  for (const theme of ['Light', 'Dark']) {
    const button = page.getByRole('button', { name: theme, exact: true })
    await button.press('Enter')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(button).toHaveCSS('outline-style', 'solid')
    await checkReflow(page)
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(
      report.violations.map((v) => v.id),
      theme
    ).toEqual([])
  }
  await listener.evaluate((controller) => controller.abort())
  await listener.dispose()
  await enlarged.evaluate((el) => {
    el.parentNode?.removeChild(el)
  })
  await page.setViewportSize(viewport)
}
