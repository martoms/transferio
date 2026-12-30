import { expect, test } from '@playwright/test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'

test('Scan QR camera reads a real invitation without navigation and releases the track', async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 375, height: 780 } })
  await host.goto('/')
  const qr = host.getByRole('img', { name: 'Invitation QR code' })
  await expect(qr).toBeVisible()
  const img = (await qr.screenshot()).toString('base64')
  const other = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      xmlns: 'http://www.w3.org/2000/svg',
      value: 'https://unrelated.invalid/',
      size: 256,
      marginSize: 4,
    })
  )
  let navigatedOffsite = false
  guest.on('request', (req) => {
    if (new URL(req.url()).origin === 'https://unrelated.invalid') navigatedOffsite = true
  })
  await guest.addInitScript(
    ({ png, other }) => {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: async () => {
          document.documentElement.dataset.cameraStarted = '1'
          const image = new Image()
          image.src = 'data:image/png;base64,' + png
          const foreign = new Image()
          foreign.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(other)
          await Promise.all([image.decode(), foreign.decode()])
          const c = document.createElement('canvas')
          c.width = 360
          c.height = 360
          const ctx = c.getContext('2d')!
          ctx.imageSmoothingEnabled = false
          const stream = c.captureStream(10)
          const timer = setInterval(() => {
            if (stream.getTracks().every((t) => t.readyState === 'ended')) {
              document.documentElement.dataset.cameraReleased = '1'
              clearInterval(timer)
              return
            }
            ctx.drawImage(
              document.documentElement.dataset.allowRealQR ? image : foreign,
              0,
              0,
              360,
              360
            )
          }, 80)
          return stream
        },
      })
    },
    { png: img, other }
  )
  await guest.goto(new URL('/', host.url()).href)
  const start = guest.getByRole('button', { name: 'Scan QR', exact: true })
  await expect(start).toBeVisible()
  await expect(guest.locator('html')).not.toHaveAttribute('data-camera-started', '1')
  const home = guest.url()
  await start.click()
  await expect(guest.getByRole('dialog').getByRole('status')).toContainText(
    'not a Transferio invitation'
  )
  expect(navigatedOffsite).toBe(false)
  expect(guest.url()).toBe(home)
  await guest.evaluate(() => {
    document.documentElement.dataset.allowRealQR = '1'
  })
  const digits = guest.getByLabel('Verification digits')
  await expect(digits).toBeVisible()
  await expect(host.getByLabel('Verification digits')).toHaveText(await digits.innerText())
  expect(guest.url()).toBe(home)
  await expect(guest.locator('html')).toHaveAttribute('data-camera-released', '1')
  await expect(guest.getByRole('button', { name: 'Codes match' })).toBeVisible()
  await expect(guest.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
  await guest.close()
})

test('Scan QR camera denial leaves a focused manual fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        throw new DOMException('Denied', 'NotAllowedError')
      },
    })
  })
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Scan QR', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Scan a Transferio QR' })
  await expect(dialog.getByRole('status')).toContainText('Camera access is off')
  await dialog.getByRole('button', { name: 'Enter code instead' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByLabel('Have a code or link?')).toBeFocused()
})
