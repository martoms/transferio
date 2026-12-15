import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { checkThemes } from './layout'

const extraHTTPHeaders = { 'x-transferio-suite': 'files' }
test.use({ extraHTTPHeaders })

const pair = async (page: Page, browser: Browser, bothSupportFiles = true) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 780 },
    extraHTTPHeaders,
  })
  const guest = await context.newPage()
  await page.goto('/')
  await guest.goto('/')
  for (const tab of [page, guest])
    await expect(tab.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await guest.getByLabel('Have a code or link?').fill(await page.locator('.code').innerText())
  await guest.getByRole('button', { name: 'Join', exact: true }).click()
  await page.getByRole('button', { name: 'Codes match' }).click()
  await expect(guest.getByRole('status')).toContainText('Other device confirmed')
  for (const tab of [page, guest]) await expect(tab.locator('input[type=file]')).toHaveCount(0)
  await guest.getByRole('button', { name: 'Codes match' }).click()
  for (const tab of [page, guest]) {
    await expect(tab.getByLabel('Message', { exact: true })).toBeVisible()
    if (bothSupportFiles)
      await expect(tab.getByRole('button', { name: 'Choose files' })).toBeEnabled()
  }
  return guest
}

test('FILE-002 | a text-only peer still exchanges messages and receipts', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    const send = RTCDataChannel.prototype.send
    RTCDataChannel.prototype.send = function (data) {
      if (typeof data === 'string' && JSON.parse(data).type === 'files-ready') return
      return Reflect.apply(send, this, [data])
    }
  })
  const guest = await pair(page, browser, false)
  for (const [sender, receiver] of [
    [page, guest],
    [guest, page],
  ]) {
    await sender.getByLabel('Message', { exact: true }).fill('sample')
    await sender.getByLabel('Message', { exact: true }).press('Control+Enter')
    await expect(receiver.getByText('Received', { exact: true })).toBeVisible()
    await expect(sender.getByText('Delivered', { exact: true })).toBeVisible()
  }
  await expect(guest.getByRole('button', { name: 'Choose files' })).toHaveCount(0)
  await guest.context().close()
})

const sample = (length: number) => ({
  name: 'synthetic.bin',
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(Array.from({ length }, (_, i) => i % 256)),
})

const save = async (page: Page, expected: Buffer) => {
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Save file' }).first().click()
  const saved = await download
  expect((await readFile(await saved.path())).equals(expected)).toBe(true)
  await saved.delete()
}

test('FILE-001 to FILE-003 | review locally and send in both directions', async ({
  page,
  browser,
}) => {
  const guest = await pair(page, browser)
  for (const tab of [page, guest]) await tab.route('**/api/signal', (route) => route.abort())
  const file = sample(70001)
  await page.locator('input[type=file]').setInputFiles([sample(0), file])
  await page.getByRole('button', { name: 'Unstage file' }).first().click()
  await expect(guest.getByText(file.name)).toHaveCount(0)
  await page.getByLabel('Message', { exact: true }).fill('sample')
  await page.getByLabel('Message', { exact: true }).press('Control+Enter')
  await expect(guest.locator('pre')).toHaveCount(1)
  await expect(guest.getByText(file.name)).toHaveCount(0)
  await page.getByRole('button', { name: 'Send files' }).click()
  await save(guest, file.buffer)
  await guest.locator('input[type=file]').setInputFiles(sample(0))
  await guest.getByRole('button', { name: 'Send files' }).click()
  await save(page, Buffer.alloc(0))
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(guest.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  await save(guest, file.buffer)
  guest.once('dialog', (d) => d.dismiss())
  await guest.getByRole('button', { name: 'New pairing' }).click()
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(1)
  guest.once('dialog', (d) => d.accept())
  await guest.getByRole('button', { name: 'Remove from Transferio' }).click()
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await page.unroute('**/api/signal')
  await page.reload()
  await expect(page.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await guest.context().close()
})

test('FILE-007 | resume at a nonzero confirmed offset after closing a live channel', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    const send = RTCDataChannel.prototype.send
    let interrupted = false
    RTCDataChannel.prototype.send = function (data) {
      if (typeof data === 'string') {
        const packet = JSON.parse(data)
        if (packet.type === 'file-chunk' && packet.offset > 0 && !interrupted) {
          interrupted = true
          this.close()
          return
        }
        if (packet.type === 'file-chunk' && interrupted && !document.body.dataset.resumed) {
          document.body.dataset.resumed = String(packet.offset)
        }
      }
      return Reflect.apply(send, this, [data])
    }
  })
  const guest = await pair(page, browser)
  let leaked = false
  for (const tab of [page, guest])
    tab.on('request', (request) => {
      if (
        request.url().endsWith('/api/signal') &&
        /synthetic\.bin|file-chunk|file-offer/.test(request.postData() ?? '')
      )
        leaked = true
    })
  const file = sample(128000)
  await page.locator('input[type=file]').setInputFiles(file)
  await page.getByRole('button', { name: 'Send files' }).click()
  await expect(guest.getByRole('link', { name: 'Save file' })).toBeVisible({ timeout: 45000 })
  await save(guest, file.buffer)
  await expect(page.locator('body')).toHaveAttribute('data-resumed', '32768')
  await expect(page.getByText('Delivered', { exact: true })).toBeVisible()
  expect(leaked).toBe(false)
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(guest.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  guest.once('dialog', (d) => d.accept())
  await guest.getByRole('button', { name: 'Remove from Transferio' }).press('Enter')
  await expect(guest.getByRole('button', { name: 'New invitation' })).toBeFocused()
  await guest.context().close()
})

test('FILE-009 | a failed stop write reconciles the queue on the new connection', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    const slice = File.prototype.slice
    let failed = false
    File.prototype.slice = function (...args) {
      if (!failed && this.size === 3) {
        failed = true
        throw new Error('Synthetic read failure')
      }
      return slice.apply(this, args)
    }
    const send = RTCDataChannel.prototype.send
    RTCDataChannel.prototype.send = function (data) {
      if (typeof data === 'string' && JSON.parse(data).type === 'file-stop') {
        document.body.dataset.blocked = 'yes'
        throw new Error('Synthetic write failure')
      }
      return Reflect.apply(send, this, [data])
    }
  })
  const guest = await pair(page, browser)
  const file = sample(517)
  await page.locator('input[type=file]').setInputFiles([sample(3), file])
  await page.getByRole('button', { name: 'Send files' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-blocked', 'yes')
  await expect(guest.getByRole('link', { name: 'Save file' })).toBeVisible({ timeout: 45000 })
  await save(guest, file.buffer)
  await expect(page.getByText('Read failed')).toBeVisible()
  await guest.context().close()
})

test('FILE-005 | saving keeps a full tab paused, text still works and removal resumes it', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000)
  const guest = await pair(page, browser)
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles(Array.from({ length: 100 }, () => sample(0)))
  await page.getByRole('button', { name: 'Send files' }).click()
  await expect(guest.locator('.files a[download]')).toHaveCount(100, { timeout: 60_000 })
  const file = sample(257)
  await picker.setInputFiles(file)
  await page.getByRole('button', { name: 'Send files' }).click()
  await expect(page.locator('.file-warning')).toContainText('Waiting for space')
  await expect(guest.locator('.file-warning')).toContainText('Remove one file')
  await save(guest, Buffer.alloc(0))
  await page.getByLabel('Message', { exact: true }).fill('sample')
  await page.getByLabel('Message', { exact: true }).press('Control+Enter')
  await expect(guest.locator('pre')).toHaveCount(1)
  await expect(guest.locator('.file-warning')).toBeVisible()
  await expect(guest.locator('.files a[download]')).toHaveCount(100)
  guest.once('dialog', (d) => d.accept())
  await guest.getByRole('button', { name: 'Remove from Transferio' }).first().click()
  await expect(guest.locator('.file-warning')).toHaveCount(0)
  await expect(guest.locator('.files a[download]')).toHaveCount(100)
  await save(guest, file.buffer)
  await expect(page.locator('.file-warning')).toHaveCount(0)
  await guest.context().close()
})

test('FILE-010 | review and save with keyboard and enlarged text in both themes', async ({
  page,
  browser,
}) => {
  const guest = await pair(page, browser)
  const file = { ...sample(103), name: 'a'.repeat(180) + '.bin' }
  const choose = page.getByRole('button', { name: 'Choose files' })
  const opened = page.waitForEvent('filechooser')
  await choose.press('Enter')
  await (await opened).setFiles(file)
  await expect(page.getByRole('status')).toContainText('Review')
  await expect(page.locator('.staged bdi')).toHaveCount(1)
  await checkThemes(page)
  await page.getByRole('button', { name: 'Send files' }).press('Enter')
  await expect(choose).toBeFocused()
  await expect(choose).toHaveCSS('outline-style', 'solid')
  const link = guest.getByRole('link', { name: 'Save file' })
  await expect(link).toBeVisible()
  await expect(guest.getByRole('status')).toContainText('File received')
  await expect(page.getByRole('status')).toContainText('File delivered')
  await checkThemes(guest)
  const download = guest.waitForEvent('download')
  await link.press('Enter')
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS('outline-style', 'solid')
  const saved = await download
  expect((await readFile(await saved.path())).equals(file.buffer)).toBe(true)
  await saved.delete()
  await guest.context().close()
})
