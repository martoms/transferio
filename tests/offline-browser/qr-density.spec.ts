import { test } from '@playwright/test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createHash } from 'node:crypto'
import { QRCodeSVG } from 'qrcode.react'
import { PNG } from 'pngjs'
import { readQR } from '../../src/ui/read-qr'

// Dense, seeded synthetic payloads of varying entropy and QR versions. These
// are test strings, not captured invitation/session data.
test('dense offline QR matrices decode at mobile and desktop raster sizes', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 820, height: 720 },
    deviceScaleFactor: 1,
  })
  try {
    for (const length of [600, 950, 1300, 1750, 1850]) {
      for (let seed = 0; seed < 3; seed++) {
        let payload = ''
        for (let n = 0; payload.length < length; n++)
          payload += createHash('sha256')
            .update(`qr-fixture:${length}:${seed}:${n}`)
            .digest('base64url')
        payload = payload.slice(0, length)
        const svg = renderToStaticMarkup(
          createElement(QRCodeSVG, {
            value: payload,
            level: 'M',
            boostLevel: false,
            size: 280,
            marginSize: 4,
            fgColor: '#000000',
            bgColor: '#ffffff',
            xmlns: 'http://www.w3.org/2000/svg',
          })
        )
        for (const width of [300, 414]) {
          await page.setContent(svg)
          const matrix = page.locator('svg')
          const modules = await matrix.evaluate((el) => (el as SVGSVGElement).viewBox.baseVal.width)
          const size = Math.floor(width / modules) * modules
          await matrix.evaluate((el, side) => {
            el.setAttribute('width', String(side))
            el.setAttribute('height', String(side))
          }, size)
          const png = PNG.sync.read(await matrix.screenshot())
          const decoded = readQR(new Uint8ClampedArray(png.data), png.width, png.height)
          if (decoded !== payload)
            throw Error(
              `Unreadable synthetic QR (${length} chars, ${modules} modules, ${png.width}px, seed ${seed})`
            )
          const scaled = new Uint8ClampedArray(560 * 560 * 4)
          for (let y = 0; y < 560; y++)
            for (let x = 0; x < 560; x++) {
              const source =
                (Math.floor((y * png.height) / 560) * png.width +
                  Math.floor((x * png.width) / 560)) *
                4
              scaled.set(png.data.subarray(source, source + 4), (y * 560 + x) * 4)
            }
          if (readQR(scaled, 560, 560) !== payload)
            throw Error(
              `Unreadable resampled QR (${length} chars, ${modules} modules, ${png.width}px, seed ${seed})`
            )
        }
      }
    }
  } finally {
    await page.close()
  }
})
