import { expect, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

test('PAIR-001, PAIR-004, TEXT-001 and TEXT-004 | scan once, approve twice and copy', async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 375, height: 780 } })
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
  await host.getByRole('button', { name: 'Codes match' }).click()
  await expect(guest.getByRole('status')).toContainText('Other device confirmed')
  for (const tab of [host, guest]) {
    await expect(tab.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
  }
  await guest.getByRole('button', { name: 'Codes match' }).click()
  const message = '  one 🪴\n  <b>two</b>'
  await host.getByLabel('Message').fill(message)
  await host.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(guest.locator('pre')).toHaveJSProperty('textContent', message)
  await expect(host.getByText('Delivered', { exact: true })).toBeVisible()
  expect(await guest.locator('body').getAttribute('data-copied')).toBeNull()
  await guest.getByRole('button', { name: 'Copy', exact: true }).click()
  expect((await guest.locator('body').getAttribute('data-copied')) === message).toBe(true)
  await guest.close()
})
