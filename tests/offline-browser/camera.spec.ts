import { test, expect, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { readQR } from '../../src/ui/read-qr'

// Feed the actual app-rendered QR to getUserMedia through a real CanvasCaptureMediaStream.
// No camera permission is granted to a live camera; do not persist fixtures or session material.
const feed = async (page: Page, source: Page) => {
  const image = source.getByRole('img', { name: 'Offline exchange QR' })
  const bytes = await image.screenshot()
  const png = PNG.sync.read(bytes)
  const raw = await source.getByLabel('Outgoing code').inputValue()
  if (readQR(new Uint8ClampedArray(png.data), png.width, png.height) !== raw)
    throw Error(
      `Unreadable camera source QR (${raw.length} chars, ${png.width}px, ${await image.getAttribute('viewBox')})`
    )
  await page.evaluate((base64) => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async (constraints: MediaStreamConstraints) => {
        if (constraints.audio !== false) throw Error('Unexpected audio access')
        const img = new Image()
        img.src = 'data:image/png;base64,' + base64
        await img.decode()
        const c = document.createElement('canvas')
        // Simulate a close-up view of the displayed image with integer optical scaling.
        // Uneven pixel resampling is additionally verified across seeded dense matrices.
        const zoom = Math.max(1, Math.floor(900 / img.naturalWidth))
        c.width = img.naturalWidth * zoom
        c.height = img.naturalHeight * zoom
        const ctx = c.getContext('2d')!
        ctx.imageSmoothingEnabled = false
        const media = c.captureStream(12)
        const paint = () => {
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, c.width, c.height)
          ctx.drawImage(img, 0, 0, c.width, c.height)
        }
        const timer = setInterval(() => {
          if (media.getTracks().every((t) => t.readyState === 'ended')) {
            document.body.dataset.cameraStopped = 'yes'
            clearInterval(timer)
            return
          }
          paint()
        }, 80)
        paint()
        return media
      },
    })
  }, bytes.toString('base64'))
}
test('two offline camera scans pair with no signaling and release both cameras', async ({
  browser,
}) => {
  const origin = 'http://127.0.0.1:4199'
  const host = await browser.newPage({ viewport: { width: 820, height: 860 } })
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } })
  let requests = 0
  try {
    for (const p of [host, guest]) {
      await p.context().route('**/api/**', (r) => {
        requests++
        return r.abort()
      })
      await p.goto(origin + '/#offline')
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await expect
        .poll(() => p.evaluate(() => Boolean(navigator.serviceWorker.controller)))
        .toBe(true)
      // Static shell and lazy decoder must still work without any network responses.
      await p.context().setOffline(true)
      await p.reload()
      await expect(p.getByRole('heading', { name: 'Pair offline' })).toBeVisible()
      // CDP network offline may disable usable LAN interfaces, unlike turning off WAN.
      // Restore the LAN but reject *every* uncached HTTP request, including online signaling.
      await p.context().route('**/*', (r) => {
        requests++
        return r.abort()
      })
      await p.context().setOffline(false)
    }
    await host.getByRole('button', { name: 'Create offline invitation' }).click()
    await feed(guest, host)
    await guest.getByRole('button', { name: 'Scan QR', exact: true }).click()
    await expect(guest.getByRole('heading', { name: '2. Send this reply back' })).toBeVisible({
      timeout: 20000,
    })
    await expect(guest.locator('body')).toHaveAttribute('data-camera-stopped', 'yes')
    await feed(host, guest)
    await host.getByRole('button', { name: 'Scan QR', exact: true }).click()
    await expect(host.locator('body')).toHaveAttribute('data-camera-stopped', 'yes', {
      timeout: 20000,
    })
    for (const p of [host, guest])
      await expect(p.getByLabel('Verification digits')).toBeVisible({ timeout: 20000 })
    if (
      (await host.getByLabel('Verification digits').innerText()) !==
      (await guest.getByLabel('Verification digits').innerText())
    )
      throw Error('Comparison mismatch')
    for (const p of [host, guest]) await p.getByRole('button', { name: 'Codes match' }).click()
    for (const p of [host, guest])
      await expect(p.getByRole('heading', { name: 'Devices connected' })).toBeVisible()
    await host.getByRole('tab', { name: 'Text', exact: true }).click()
    await host.getByRole('textbox', { name: 'Message', exact: true }).fill('Two QR scans')
    await host.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(guest.locator('pre').filter({ hasText: 'Two QR scans' })).toBeVisible()
    expect(requests).toBe(0)
  } finally {
    await host.close()
    await guest.close()
  }
})
