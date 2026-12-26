import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { PNG } from 'pngjs'

test('branded install, offline fresh launch, private cache and online retry', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true)
  const cdp = await context.newCDPSession(page)
  const manifest = await cdp.send('Page.getAppManifest')
  expect(manifest.errors).toEqual([])
  const installability = await cdp.send('Page.getInstallabilityErrors')
  expect(installability.installabilityErrors).toEqual([])
  const data = JSON.parse(manifest.data!)
  expect(data).toMatchObject({
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    name: 'Transferio',
  })
  for (const icon of data.icons) {
    const response = await context.request.get(new URL(icon.src, page.url()).href)
    const png = PNG.sync.read(await response.body())
    expect(png.width + 'x' + png.height).toBe(icon.sizes)
  }
  // Opaque POST traffic and query-bearing URLs are not part of the application shell.
  const onlinePrivate = await page.evaluate(async () => {
    const response = await fetch('/api/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    return response.headers.get('content-type')
  })
  expect(onlinePrivate).toContain('json')
  await page.evaluate(() => fetch('/favicon.svg?test-only=private').then(() => undefined))
  const result = await page.evaluate(async () => {
    const [cacheName] = (await caches.keys()).filter((key) =>
      key.startsWith('transferio-app-shell-v1:')
    )
    const urls = (await (await caches.open(cacheName)).keys()).map((req) => new URL(req.url))
    return {
      shell: urls.some((u) => u.pathname === '/index.html'),
      staticOnly: urls.every(
        (u) =>
          !u.hash &&
          !u.search &&
          (/^\/assets\/[\w.-]+\.(?:js|css|woff2)$/.test(u.pathname) ||
            /^\/icons\/[\w-]+\.png$/.test(u.pathname) ||
            ['/index.html', '/favicon.svg', '/manifest.webmanifest'].includes(u.pathname))
      ),
    }
  })
  expect(result).toEqual({ shell: true, staticOnly: true })
  await context.setOffline(true)
  const offline = await context.newPage()
  await offline.goto('/')
  await expect(offline.getByRole('status')).toContainText('You are offline')
  await expect(offline.getByRole('img', { name: 'Invitation QR code' })).toHaveCount(0)
  const audit = await new AxeBuilder({ page: offline }).analyze()
  expect(audit.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
    []
  )
  await context.setOffline(false)
  await offline.getByRole('button', { name: 'New invitation' }).click()
  await expect(offline.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
})
