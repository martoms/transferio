import { textTab, openHistory, closeHistory } from './activity'
import { expect, test } from '@playwright/test'
import { confirmCode } from './confirm'

test('A11Y-001, A11Y-003, TEXT-005 | repeat copies, keyboard recovery and scoped manual copy', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  await guest.addInitScript(() => {
    const send = RTCDataChannel.prototype.send
    let hold = true
    RTCDataChannel.prototype.send = function (data) {
      if (hold && typeof data === 'string' && JSON.parse(data).type === 'receipt') {
        hold = false
        return
      }
      return Reflect.apply(send, this, [data])
    }
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => {} },
      configurable: true,
    })
  })
  await page.goto('/')
  await guest.goto('/')
  const code = await page.locator('.code').innerText()
  await guest.getByRole('textbox', { name: 'Have a code or link?' }).fill(code)
  await guest.getByRole('button', { name: 'Join', exact: true }).press('Enter')
  await confirmCode(page, guest)
  const text = '  synthetic\n  manual 🪴'
  await textTab(page)
  const editor = page.getByLabel('Message', { exact: true })
  await editor.fill(text)
  await editor.press('Control+Enter')
  await expect(guest.getByRole('dialog').getByRole('tab', { name: /^Text/ })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  await openHistory(page, 'Text')
  await expect(guest.locator('pre')).toHaveCount(1)
  const retry = page.getByRole('button', { name: 'Retry' })
  await retry.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Delivered', { exact: true })).toBeVisible()
  const retainedAfterRetry = await page.evaluate(() => document.activeElement !== document.body)
  await closeHistory(page)
  await editor.fill('second sample')
  await editor.press('Control+Enter')
  await openHistory(page, 'Text')
  await expect(page.getByText('Delivered', { exact: true })).toHaveCount(2)
  const copies = page.getByRole('button', { name: 'Copy', exact: true })
  await copies.first().press('Enter')
  const status = page.getByRole('status')
  await expect(status).toHaveText('Message copied.')
  await status.evaluate((el) => {
    new MutationObserver(() => {
      el.setAttribute('data-announced', 'yes')
    }).observe(el, { subtree: true, childList: true, characterData: true })
  })
  await copies.last().press('Enter')
  await expect(copies.last()).toBeFocused()
  await expect(status).toHaveAttribute('data-announced', 'yes')
  const repeated = await status.getAttribute('data-announced')
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('Denied')
        },
      },
    })
  )
  await copies.last().press('Enter')
  await expect(status).toContainText('copy it manually')
  const scopedSelection = (await page.evaluate(() => getSelection()?.toString())) === text
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Remove', exact: true }).last().press('Enter')
  await expect(page.locator('pre')).toHaveCount(1)
  const retainedAfterRemoval = await page.evaluate(() => document.activeElement !== document.body)
  expect({ retainedAfterRetry, retainedAfterRemoval, scopedSelection }).toEqual({
    retainedAfterRetry: true,
    retainedAfterRemoval: true,
    scopedSelection: true,
  })
  expect(repeated).toBe('yes')
  await closeHistory(page)
  await page.getByRole('button', { name: 'Disconnect' }).click()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'New pairing' }).click()
  await expect(page.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await expect(page.locator('pre')).toHaveCount(0)
  await guest.close()
})
