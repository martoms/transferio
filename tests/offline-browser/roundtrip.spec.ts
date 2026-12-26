import { expect, test, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { readQR } from '../../src/ui/read-qr'
import { readFile } from 'node:fs/promises'

async function outgoing(page: Page) {
  await expect(page.getByLabel('Outgoing code')).toBeAttached()
  const text = await page.getByLabel('Outgoing code').inputValue()
  if (text.length <= 1850) {
    const image = page.getByRole('img', { name: 'Offline exchange QR' })
    const p = PNG.sync.read(await image.screenshot())
    const qr = readQR(new Uint8ClampedArray(p.data), p.width, p.height)
    const modules = await image.getAttribute('viewBox')
    if (qr !== text)
      throw Error(
        `Could not decode offline QR (${p.width}x${p.height}, ${text.length} chars, ${modules} modules)`
      )
  }
  return text
}
async function incoming(page: Page, label: string, code: string) {
  // Do not put even synthetic session-local ICE material in Playwright call logs.
  await page.getByLabel(label).evaluate((el, value) => {
    const input = el as HTMLTextAreaElement
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, code)
}
test('offline entry exchanges QR and return codes, mutually confirms and sends text/file without signaling', async ({
  browser,
}) => {
  const origin = 'http://127.0.0.1:4199'
  const a = await browser.newContext(),
    b = await browser.newContext({ viewport: { width: 390, height: 800 } })
  let remote = 0,
    signaling = 0
  for (const c of [a, b]) {
    await c.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) {
        remote++
        return route.abort()
      }
      if (url.pathname.startsWith('/api/')) {
        signaling++
        return route.abort()
      }
      return route.continue()
    })
    await c.addInitScript(() => {
      Object.defineProperty(navigator, 'onLine', { get: () => false })
      const rtc = window.RTCPeerConnection
      window.RTCPeerConnection = class extends rtc {
        constructor(configuration?: RTCConfiguration) {
          if (configuration?.iceServers?.length || !configuration)
            throw Error('Expected local-only WebRTC')
          super(configuration)
        }
      }
    })
  }
  try {
    const host = await a.newPage(),
      guest = await b.newPage()
    for (const p of [host, guest]) await p.goto(origin + '/#offline')
    await host.getByRole('button', { name: 'Create offline invitation' }).click()
    const offer = await outgoing(host)
    await guest.getByRole('button', { name: 'Join offline invitation' }).click()
    await incoming(guest, 'Enter invitation', offer)
    await guest.getByRole('button', { name: 'Create reply' }).click()
    const answer = await outgoing(guest)
    const wrong = answer.replace(
      /^(TIO1\.A\.)([a-f0-9])/,
      (_, p: string, x: string) => p + (x === 'a' ? 'b' : 'a')
    )
    await incoming(host, 'Enter reply', wrong)
    await host.getByRole('button', { name: 'Connect devices' }).click()
    await expect(host.getByRole('alert')).toContainText('Could not use this code')
    await expect(guest.getByRole('button', { name: 'Choose files' })).toHaveCount(0)
    await incoming(host, 'Enter reply', answer)
    await host.getByRole('button', { name: 'Connect devices' }).click()
    const digits = guest.getByLabel('Verification digits')
    await expect(digits).toBeVisible({ timeout: 20000 })
    if ((await digits.innerText()) !== (await host.getByLabel('Verification digits').innerText()))
      throw Error('Binding mismatch')
    await guest.getByRole('button', { name: 'Codes match' }).click()
    await expect(guest.getByRole('button', { name: 'Choose files' })).toHaveCount(0)
    await expect(host.getByRole('button', { name: 'Choose files' })).toHaveCount(0)
    await host.getByRole('button', { name: 'Codes match' }).click()
    for (const p of [host, guest])
      await expect(p.getByRole('heading', { name: 'Devices connected' })).toBeVisible()
    const sample = Buffer.from(Array.from({ length: 35413 }, (_, i) => (i * 3) % 253))
    const download = host.waitForEvent('download')
    await guest
      .locator('input[type=file]')
      .setInputFiles({ name: 'fixture.bin', mimeType: 'application/octet-stream', buffer: sample })
    const d = await download
    if (!(await readFile((await d.path())!)).equals(sample)) throw Error('File mismatch')
    await d.delete()
    const close = host.getByRole('button', { name: 'Close history' })
    await expect(close).toBeVisible()
    await close.click()
    await host.getByRole('tab', { name: 'Text', exact: true }).click()
    await host.getByRole('textbox', { name: 'Message', exact: true }).fill('Offline test fixture')
    await host.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(guest.locator('pre').filter({ hasText: 'Offline test fixture' })).toBeVisible()
    expect(signaling).toBe(0)
    expect(remote).toBe(0)
  } finally {
    await a.close()
    await b.close()
  }
})
