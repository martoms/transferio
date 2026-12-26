import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
const icon = readFileSync('public/favicon.svg', 'utf8')
mkdirSync('public/icons', { recursive: true })
const browser = await chromium.launch(
  process.env.ICON_BROWSER ? { channel: process.env.ICON_BROWSER } : {}
)
try {
  for (const [name, size, mask] of [
    ['transferio-192', 192, false],
    ['transferio-512', 512, false],
    ['transferio-maskable-512', 512, true],
    ['apple-touch-icon', 180, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    })
    await page.setContent(
      '<style>*{margin:0}body{display:grid;place-items:center;height:100vh;background:' +
        (mask ? '#5eead4' : 'transparent') +
        '}svg{height:auto;width:' +
        (mask ? '76%' : '100%') +
        '}</style>' +
        icon
    )
    await page.screenshot({ path: 'public/icons/' + name + '.png', omitBackground: true })
    await page.close()
  }
} finally {
  await browser.close()
}
