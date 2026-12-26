// Exercise the packaged (not dev-server) web assets with a local-only Android-origin context.
// Does not substitute for testing real WebView permissions, the camera, LAN or document picker.
import { chromium, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve, relative, extname } from 'node:path'
import { createHash } from 'node:crypto'

const dist = resolve(process.argv[2] ?? 'android/app/build/generated/transferio-web')
const android = 'https://appassets.androidplatform.net'
const web = 'https://transferio.martomz.com'
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
const browser = await chromium.launch()
let blocked = 0
try {
  const host = await browser.newContext({
    viewport: { width: 390, height: 800 },
    serviceWorkers: 'block',
  })
  const guest = await browser.newContext({ serviceWorkers: 'block' })
  for (const [context, origin] of [
    [host, android],
    [guest, web],
  ]) {
    await context.route('**/*', async (route) => {
      const u = new URL(route.request().url())
      if (u.origin !== origin || u.pathname.startsWith('/api/')) {
        blocked++
        return route.abort()
      }
      const path = resolve(dist, '.' + (u.pathname === '/' ? '/index.html' : u.pathname))
      if (relative(dist, path).startsWith('..')) return route.abort()
      const body = await readFile(path).catch(() => null)
      return route.fulfill({
        status: body ? 200 : 404,
        contentType: mime[extname(path)] ?? 'application/octet-stream',
        headers:
          origin === android
            ? {
                'Content-Security-Policy':
                  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' blob:; frame-src 'none'; frame-ancestors 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
                'X-Content-Type-Options': 'nosniff',
                'Permissions-Policy': 'microphone=(), geolocation=()',
              }
            : {},
        body: body ?? '',
      })
    })
    await context.addInitScript(() =>
      Object.defineProperty(navigator, 'onLine', { get: () => false })
    )
  }
  // Stand in only for the document picker; capture byte-accurate chunks for the JS bridge contract.
  const chunks = []
  let complete = false,
    size = -1
  await host.exposeFunction('testSaveMessage', (raw) => {
    const msg = JSON.parse(raw)
    if (msg.op === 'begin') {
      size = msg.size
      return 'next'
    }
    if (msg.op === 'chunk') {
      const b = Buffer.from(msg.data, 'base64')
      if (b.length > 32768) throw Error('Unbounded chunk')
      chunks.push(b)
      return 'next'
    }
    if (msg.op === 'end') {
      complete = true
      return 'saved'
    }
    throw Error('Unexpected save operation')
  })
  await host.addInitScript(() => {
    const host = {
      onmessage: null,
      postMessage: async (m) => {
        const response = await globalThis.testSaveMessage(m)
        queueMicrotask(() => host.onmessage?.({ data: response }))
      },
    }
    globalThis.TransferioFileSave = host
  })
  const a = await host.newPage(),
    b = await guest.newPage()
  await a.goto(android + '/android-home.html')
  await expect(a.getByRole('button', { name: 'Scan QR' })).toBeVisible()
  await expect(a.getByRole('link', { name: 'Online workspace' })).toHaveAttribute('href', web + '/')
  await a.getByRole('link', { name: 'Pair offline' }).click()
  await b.goto(web + '/#offline')
  await a.getByRole('button', { name: 'Create offline invitation' }).click()
  const outgoing = async (p) => {
    const box = p.getByLabel('Outgoing code')
    await box.waitFor({ state: 'attached' })
    return box.inputValue()
  }
  const incoming = async (p, label, x) =>
    p.getByLabel(label).evaluate((el, s) => {
      Object.getOwnPropertyDescriptor(globalThis.HTMLTextAreaElement.prototype, 'value').set.call(
        el,
        s
      )
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, x)
  const offer = await outgoing(a)
  await b.getByRole('button', { name: 'Join offline invitation' }).click()
  await expect(b.getByRole('button', { name: 'Scan QR' })).toBeVisible()
  await incoming(b, 'Enter invitation', offer)
  await b.getByRole('button', { name: 'Create reply' }).click()
  await incoming(a, 'Enter reply', await outgoing(b))
  await a.getByRole('button', { name: 'Connect devices' }).click()
  await expect(a.getByLabel('Verification digits')).toBeVisible({ timeout: 20000 })
  if (
    (await a.getByLabel('Verification digits').innerText()) !==
    (await b.getByLabel('Verification digits').innerText())
  )
    throw Error('Code mismatch')
  for (const p of [a, b]) await p.getByRole('button', { name: 'Codes match' }).click()
  for (const p of [a, b])
    await expect(p.getByRole('heading', { name: 'Devices connected' })).toBeVisible()
  const sample = Buffer.from(Array.from({ length: 70003 }, (_, i) => (i * 7) % 253))
  await b
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.bin', mimeType: 'application/octet-stream', buffer: sample })
  await expect.poll(() => complete, { timeout: 15000 }).toBe(true)
  if (size !== sample.length || !Buffer.concat(chunks).equals(sample))
    throw Error('File bytes differ')
  await a.getByRole('button', { name: 'Close history' }).click()
  await a.getByRole('tab', { name: 'Text', exact: true }).click()
  await a.getByRole('textbox', { name: 'Message', exact: true }).fill('Packaged offline proof')
  await a.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(b.locator('pre').filter({ hasText: 'Packaged offline proof' })).toBeVisible()
  if (blocked) throw Error('Unexpected online request')
  console.log(
    'PASS: first-use packaged mobile shell, scan entry, offline browser pair, text, 70,003-byte download via bounded bridge; no signaling or external requests. Fixture SHA-256:',
    createHash('sha256').update(sample).digest('hex')
  )
} finally {
  await browser.close()
}
