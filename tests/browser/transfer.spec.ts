import { textTab, openHistory, closeHistory } from './activity'
import { expect, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

test('PAIR-001, PAIR-004, TEXT-001 and TEXT-004 | scan, confirm on phone and copy', async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 375, height: 780 } })
  const message = '  one 🪴\n  <b>two</b>'
  const reverse = '  <img src="/unexpected" onerror="document.title=1">\n 🪴 ' + 'x'.repeat(300)
  let leaked = false
  let setupCalls = 0
  let external = false
  for (const tab of [host, guest]) {
    tab.on('request', (request) => {
      if (request.url().endsWith('/unexpected')) external = true
      if (!request.url().endsWith('/api/signal')) return
      setupCalls++
      const body = request.postData() ?? ''
      if (
        ['one 🪴', 'unexpected', 'a=fingerprint', 'ice-ufrag', '#join='].some((part) =>
          body.includes(part)
        )
      )
        leaked = true
    })
  }
  await guest.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value
        },
      },
    })
  })
  await host.goto('/')
  const qr = host.getByRole('img', { name: 'Invitation QR code' })
  await expect(qr).toBeVisible()
  const { width, height, data } = PNG.sync.read(await qr.screenshot())
  const invite = jsQR(new Uint8ClampedArray(data), width, height)
  if (!invite) throw new Error('QR was unreadable')
  // Keep the URL out of Playwright navigation errors and reports.
  await guest.evaluate((url) => {
    location.replace(url)
  }, invite.data)
  const digits = host.getByLabel('Verification digits')
  await expect(digits).toHaveText(/^\d{3} \d{3}$/)
  await expect(guest.getByLabel('Verification digits')).toBeVisible()
  expect(
    (await guest.getByLabel('Verification digits').innerText()) === (await digits.innerText())
  ).toBe(true)
  await expect(host.getByRole('button', { name: 'Codes match' })).toHaveCount(0)
  await expect(host.getByRole('heading', { name: 'Confirm on your other device' })).toBeVisible()
  for (const tab of [host, guest]) {
    await expect(tab.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
  }
  await guest.getByRole('button', { name: 'Codes match' }).click()
  await textTab(host)
  await expect(host.getByLabel('Message', { exact: true })).toBeVisible()
  expect(setupCalls).toBeGreaterThan(0)
  const calls = setupCalls
  for (const tab of [host, guest]) await tab.route('**/api/signal', (route) => route.abort())
  await host.getByLabel('Message', { exact: true }).fill(message)
  await openHistory(guest, 'Text')
  await expect(guest.locator('pre')).toHaveCount(0)
  await host.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(guest.locator('pre')).toHaveJSProperty('textContent', message)
  await openHistory(host, 'Text')
  await expect(host.getByText('Delivered', { exact: true })).toBeVisible()
  expect(await guest.locator('body').getAttribute('data-copied')).toBeNull()
  await guest.getByRole('button', { name: 'Copy', exact: true }).click()
  expect((await guest.locator('body').getAttribute('data-copied')) === message).toBe(true)
  await closeHistory(guest)
  await textTab(guest)
  await guest.getByLabel('Message', { exact: true }).fill(reverse)
  await guest.getByLabel('Message', { exact: true }).press('Control+Enter')
  await expect(host.locator('pre').first()).toHaveJSProperty('textContent', reverse)
  await expect(host.locator('pre img')).toHaveCount(0)
  expect(external).toBe(false)
  expect(leaked).toBe(false)
  expect(setupCalls).toBe(calls)
  expect(
    await guest.evaluate(
      () =>
        Object.keys(localStorage).join(',') === 'transferio.theme' && sessionStorage.length === 0
    )
  ).toBe(true)
  await openHistory(guest, 'Text')
  await guest.setViewportSize({ width: 320, height: 720 })
  expect(
    await guest
      .locator('pre')
      .first()
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
  ).toBe(true)
  await host.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('Denied')
        },
      },
    })
  )
  await host.getByRole('button', { name: 'Copy', exact: true }).first().click()
  await expect(host.getByRole('status')).toContainText('copy it manually')
  await expect(host.locator('pre').first()).toHaveJSProperty('textContent', reverse)
  for (const label of ['Remove', 'Clear all']) {
    host.once('dialog', (dialog) => dialog.dismiss())
    await host.getByRole('button', { name: label, exact: true }).first().click()
    await expect(host.locator('pre')).toHaveCount(2)
  }
  await closeHistory(host)
  await host.getByRole('button', { name: 'Disconnect' }).click()
  await expect(guest.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  await openHistory(guest, 'Text')
  await guest.getByRole('button', { name: 'Copy', exact: true }).first().click()
  expect((await guest.locator('body').getAttribute('data-copied')) === reverse).toBe(true)
  await guest.getByRole('button', { name: 'Copy', exact: true }).last().click()
  expect((await guest.locator('body').getAttribute('data-copied')) === message).toBe(true)
  host.once('dialog', (dialog) => dialog.dismiss())
  await host.getByRole('button', { name: 'New pairing' }).click()
  await openHistory(host, 'Text')
  await expect(host.locator('pre')).toHaveCount(2)
  host.once('dialog', (dialog) => dialog.accept())
  await host.getByRole('button', { name: 'Remove', exact: true }).first().click()
  await expect(host.locator('pre')).toHaveCount(1)
  await expect(guest.locator('pre')).toHaveCount(2)
  host.once('dialog', (dialog) => dialog.accept())
  await host.getByRole('button', { name: 'Clear all' }).click()
  await expect(host.locator('pre')).toHaveCount(0)
  await guest.unroute('**/api/signal')
  await expect(guest.locator('pre')).toHaveCount(2)
  await guest.reload()
  await expect(guest.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await expect(guest.locator('pre')).toHaveCount(0)
  await guest.close()
})
