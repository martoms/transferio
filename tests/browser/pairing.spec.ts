import { expect, test, type Browser, type Page } from '@playwright/test'
import { confirmCode } from './confirm'

const enterCode = async (host: Page, browser: Browser) => {
  const guest = await browser.newPage({ viewport: { width: 375, height: 780 } })
  await host.goto('/')
  await guest.goto('/')
  const code = await host.locator('.code').innerText()
  await guest.getByRole('textbox', { name: 'Have a code or link?' }).fill(code)
  await guest.getByRole('button', { name: 'Join', exact: true }).click()
  return guest
}
const join = async (host: Page, browser: Browser) => {
  const guest = await enterCode(host, browser)
  const digits = host.getByLabel('Verification digits')
  await expect(digits).toBeVisible()
  await expect(guest.getByLabel('Verification digits')).toHaveValue('')
  await expect(pageButton(host)).toHaveCount(0)
  return guest
}
const pageButton = (host: Page) => host.getByRole('button', { name: 'Codes match' })

test('NET-002 | explain a blocked direct path and offer a new invitation', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'RTCPeerConnection', {
      value: class {
        constructor() {
          throw new Error('Synthetic network failure')
        }
      },
    })
  })
  const guest = await enterCode(page, browser)
  await expect(page.getByRole('status')).toContainText('private network')
  await expect(page.getByRole('button', { name: 'New invitation' })).toBeVisible()
  await guest.close()
})

test('NET-003 | renegotiate a dropped direct channel with both original tabs', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    const native = RTCPeerConnection.prototype.createDataChannel
    RTCPeerConnection.prototype.createDataChannel = function (label, options) {
      const channel = native.call(this, label, options)
      window.addEventListener('interrupt-test', () => channel.close(), { once: true })
      return channel
    }
  })
  const guest = await join(page, browser)
  await confirmCode(page, guest)
  for (const tab of [page, guest])
    await expect(tab.getByRole('button', { name: 'Disconnect' })).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('interrupt-test')))
  for (const tab of [page, guest]) {
    await expect(tab.getByRole('status')).toContainText('Reconnected.', { timeout: 45000 })
    await expect(tab.getByRole('button', { name: 'Codes match' })).toHaveCount(0)
  }
  await guest.close()
})

test('PAIR-002, PAIR-004, PAIR-005 | wrong verification digits fail closed', async ({
  page,
  browser,
}) => {
  const guest = await join(page, browser)
  for (const tab of [guest, page])
    await expect(tab.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0)
  const pin = await page.getByLabel('Verification digits').innerText()
  await guest.getByLabel('Verification digits').fill(pin === '000 000' ? '000001' : '000000')
  await guest.getByRole('button', { name: 'Connect', exact: true }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Unable to pair' })).toBeVisible()
  await expect(
    guest.getByRole('heading', { name: /Connection ended|Unable to pair/ })
  ).toBeVisible()
  await guest.close()
})

test('PAIR-002, NET-004 | pasted link, mutual consent and explicit disconnect', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.link = text
        },
      },
    })
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Copy invite link' }).click()
  const link = await page.getAttribute('body', 'data-link')
  if (!link) throw new Error('Missing copied link')
  await guest.goto('/')
  await guest.getByRole('textbox', { name: 'Have a code or link?' }).fill(link)
  await guest.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(page.getByLabel('Verification digits')).toBeVisible()
  await expect(pageButton(page)).toHaveCount(0)
  await guest.getByRole('button', { name: 'Codes match' }).click()
  for (const tab of [page, guest])
    await expect(tab.getByRole('button', { name: 'Disconnect' })).toBeVisible()
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(guest.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  await guest.close()
})
