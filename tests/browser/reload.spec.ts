import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { confirmCode } from './confirm'

const extraHTTPHeaders = { 'x-transferio-suite': 'reload' }
test.use({ extraHTTPHeaders })

test('FILE-009 | when storage is blocked show a warning and recover the draft', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({ extraHTTPHeaders })
  await guest.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
  await page.goto('/')
  await guest.goto('/')
  await guest.getByLabel('Have a code or link?').fill(await page.locator('.code').innerText())
  await guest.getByRole('button', { name: 'Join', exact: true }).click()
  await confirmCode(page, guest)
  const draft = guest.getByLabel('Message', { exact: true })
  await draft.fill('Keep this draft')
  await guest.locator('input[type=file]').setInputFiles({
    name: 'sample.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(8),
  })
  await expect(guest.getByText(/Some files won’t survive/)).toBeVisible()
  await guest.reload()
  await expect(guest.getByRole('alert')).toContainText('Some files couldn’t be restored')
  await expect(draft).toHaveValue('Keep this draft')
  await expect(guest.getByRole('heading', { name: 'Devices connected' })).toBeVisible({
    timeout: 45000,
  })
  await guest.close()
})

test('NET-003, NET-004, PRIV-001, FILE-009 | refresh both roles, then start over', async ({
  page,
  browser,
}) => {
  test.setTimeout(150000)
  const guest = await browser.newPage({ extraHTTPHeaders })
  await page.goto('/')
  await guest.goto('/')
  await guest.getByLabel('Have a code or link?').fill(await page.locator('.code').innerText())
  await guest.getByRole('button', { name: 'Join', exact: true }).click()
  await confirmCode(page, guest)
  const input = guest.getByLabel('Message', { exact: true })
  await input.fill('A temporary message')
  await input.press('Control+Enter')
  await expect(guest.getByText('Delivered', { exact: true })).toBeVisible()
  await input.fill('Unsent draft')
  const sample = {
    name: 'sample.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(80000, 19),
  }
  await page.locator('input[type=file]').setInputFiles(sample)
  await page.getByRole('button', { name: 'Send files', exact: true }).click()
  const save = guest.getByRole('link', { name: /Save file/ })
  await expect(save).toBeVisible()
  await guest.locator('input[type=file]').setInputFiles(sample)
  await expect(guest.getByRole('button', { name: 'Unstage file' })).toBeVisible()
  await expect(guest.getByText(/Refresh to reconnect/)).toBeVisible()
  await guest.addInitScript(() => {
    if (sessionStorage.getItem('delayed')) return
    sessionStorage.setItem('delayed', '1')
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...args) {
      document.body.dataset.reading = 'true'
      // Defer delivery to the app until the next reload destroys this document.
      const request = Reflect.apply(open, this, args)
      request.addEventListener('success', (event) => event.stopImmediatePropagation())
      return request
    }
  })
  await guest.reload()
  await expect(guest.locator('body')).toHaveAttribute('data-reading', 'true')
  await guest.reload()
  await expect(input).toHaveValue('Unsent draft')
  await expect(guest.locator('pre')).toHaveText('A temporary message')
  await expect(guest.getByRole('button', { name: 'Unstage file' })).toBeVisible()
  await expect(guest.getByRole('heading', { name: 'Devices connected' })).toBeVisible({
    timeout: 45000,
  })
  const download = guest.waitForEvent('download')
  await save.click()
  const saved = await download
  expect((await readFile(await saved.path())).equals(sample.buffer)).toBe(true)
  await saved.delete()
  await expect(page.locator('pre')).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Devices connected' })).toBeVisible({
    timeout: 45000,
  })
  await expect(page.locator('pre')).toHaveText('A temporary message')
  await input.press('Control+Enter')
  await expect(page.locator('pre').first()).toHaveText('Unsent draft')
  const start = guest.getByRole('button', { name: 'Start over' })
  guest.once('dialog', (d) => d.dismiss())
  await start.click()
  await expect(guest.locator('pre')).toHaveCount(2)
  guest.once('dialog', (d) => d.accept())
  await start.click()
  await expect(page.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  await expect(guest.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await guest.reload()
  await expect(guest.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await expect(guest.locator('pre')).toHaveCount(0)
  await expect(save).toHaveCount(0)
  expect(await guest.evaluate(() => sessionStorage.getItem('transferio.reload.v1') === null)).toBe(
    true
  )
  await guest.close()
})
