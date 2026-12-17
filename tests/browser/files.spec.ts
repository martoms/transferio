import { textTab, filesTab, openHistory, closeHistory, accept, useDownloads } from './activity'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { checkThemes } from './layout'
import { confirmCode } from './confirm'

const extraHTTPHeaders = { 'x-transferio-suite': 'files' }
test.use({ extraHTTPHeaders })

const pair = async (page: Page, browser: Browser, bothSupportFiles = true, direct = false) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 780 },
    extraHTTPHeaders: { 'x-transferio-suite': 'file-guest' },
  })
  const guest = await context.newPage()
  if (!direct) {
    await useDownloads(page)
    await useDownloads(guest)
  }
  await page.goto('/')
  await guest.goto('/')
  for (const tab of [page, guest])
    await expect(tab.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await guest.getByLabel('Have a code or link?').fill(await page.locator('.code').innerText())
  await guest.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(guest.getByLabel('Verification digits')).toBeVisible()
  for (const tab of [page, guest]) await expect(tab.locator('input[type=file]')).toHaveCount(0)
  await confirmCode(page, guest)
  for (const tab of [page, guest]) {
    await expect(tab.getByRole('tab', { name: 'Files', exact: true })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await textTab(tab)
    await expect(tab.getByLabel('Message', { exact: true })).toBeVisible()
    await filesTab(tab)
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
    await textTab(sender)
    await sender.getByLabel('Message', { exact: true }).fill('sample')
    await sender.getByLabel('Message', { exact: true }).press('Control+Enter')
    await arrived(receiver, 'Text')
    await openHistory(sender, 'Text')
    await expect(receiver.getByText('Received', { exact: true })).toBeVisible()
    await expect(sender.getByText('Delivered', { exact: true })).toBeVisible()
    await closeHistory(sender)
    await closeHistory(receiver)
    await filesTab(sender)
  }
  await expect(guest.getByRole('button', { name: 'Choose files' })).toHaveCount(0)
  await guest.context().close()
})

const arrived = async (page: Page, tab: 'Files' | 'Text') => {
  const sheet = page.getByRole('dialog', { name: 'Transfer history' })
  await expect(sheet).toBeVisible({ timeout: 45000 })
  await expect(sheet.getByRole('tab', { name: new RegExp('^' + tab) })).toHaveAttribute(
    'aria-selected',
    'true'
  )
}
const auto = (page: Page) => page.getByRole('checkbox', { name: 'Auto-accept transfers' })

const sample = (length: number) => ({
  name: 'synthetic.bin',
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(Array.from({ length }, (_, i) => i % 256)),
})

test('FILE-001 to FILE-003 | send immediately and receive automatically in both directions', async ({
  page,
  browser,
}) => {
  const guest = await pair(page, browser)
  for (const tab of [page, guest]) await tab.route('**/api/signal', (route) => route.abort())
  const file = sample(70001)
  await expect(auto(guest)).toBeChecked()
  await expect(auto(page)).toBeChecked()
  await textTab(page)
  await page.getByLabel('Message', { exact: true }).fill('sample')
  await page.getByLabel('Message', { exact: true }).press('Control+Enter')
  await arrived(guest, 'Text')
  await expect(guest.locator('pre')).toHaveCount(1)
  await closeHistory(guest)
  await filesTab(page)
  await expect(guest.getByText(file.name)).toHaveCount(0)
  const automatic = guest.waitForEvent('download')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByRole('button', { name: 'Send files' })).toHaveCount(0)
  const downloaded = await automatic
  expect((await readFile(await downloaded.path())).equals(file.buffer)).toBe(true)
  await downloaded.delete()
  await arrived(guest, 'Files')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await closeHistory(guest)
  const emptyDownload = page.waitForEvent('download')
  await guest.locator('input[type=file]').setInputFiles(sample(0))
  const empty = await emptyDownload
  expect((await readFile(await empty.path())).equals(Buffer.alloc(0))).toBe(true)
  await empty.delete()
  await arrived(page, 'Files')
  await expect(page.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await closeHistory(page)
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(guest.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  await openHistory(guest, 'Files')
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await closeHistory(guest)
  guest.once('dialog', (d) => d.dismiss())
  await guest.getByRole('button', { name: 'New pairing' }).click()
  await openHistory(guest, 'Files')
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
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
          if (packet.offset === 32768) {
            document.addEventListener(
              'interrupt',
              () => {
                interrupted = true
                this.close()
              },
              { once: true }
            )
          }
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
  const file = sample(8 * 32768 + 9)
  const automatic = guest.waitForEvent('download')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(guest.getByRole('dialog')).toHaveCount(0)
  await expect(guest.getByRole('progressbar')).toHaveJSProperty('value', 32768)
  await page.evaluate(() => document.dispatchEvent(new Event('interrupt')))
  await arrived(guest, 'Files')
  const downloaded = await automatic
  expect((await readFile(await downloaded.path())).equals(file.buffer)).toBe(true)
  await downloaded.delete()
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await expect(page.locator('body')).toHaveAttribute('data-resumed', '32768')
  await openHistory(page, 'Files')
  await expect(page.getByText('Delivered', { exact: true })).toBeVisible()
  await closeHistory(page)
  await closeHistory(guest)
  expect(leaked).toBe(false)
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(guest.getByRole('heading', { name: 'Connection ended' })).toBeVisible()
  await openHistory(guest, 'Files')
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
  await auto(guest).uncheck()
  const file = sample(517)
  await page.locator('input[type=file]').setInputFiles([sample(3), file])
  await accept(guest)
  await expect(page.locator('body')).toHaveAttribute('data-blocked', 'yes')
  const automatic = guest.waitForEvent('download')
  await accept(guest)
  const downloaded = await automatic
  expect((await readFile(await downloaded.path())).equals(file.buffer)).toBe(true)
  await downloaded.delete()
  await arrived(guest, 'Files')
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await openHistory(page, 'Files')
  await expect(page.getByText('Read failed')).toBeVisible()
  await guest.context().close()
})

test('FILE-005 | full History pauses the queue, text works and removal resumes it', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000)
  const guest = await pair(page, browser)
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles(Array.from({ length: 100 }, () => sample(0)))
  await arrived(guest, 'Files')
  await expect(guest.locator('.sheet .files li')).toHaveCount(100, { timeout: 60_000 })
  await closeHistory(guest)
  const file = sample(257)
  await picker.setInputFiles(file)
  await expect(page.locator('.file-warning')).toContainText('Waiting for space')
  await expect(guest.locator('.file-warning')).toContainText('Remove one file')
  await openHistory(guest, 'Files')
  await textTab(page)
  await page.getByLabel('Message', { exact: true }).fill('sample')
  await page.getByLabel('Message', { exact: true }).press('Control+Enter')
  await guest.getByRole('tab', { name: /^Text/ }).click()
  await expect(guest.locator('pre')).toHaveCount(1)
  await guest.getByRole('tab', { name: /^Files/ }).click()
  await expect(guest.locator('.file-warning')).toBeVisible()
  await expect(guest.locator('.sheet .files li')).toHaveCount(100)
  const automatic = guest.waitForEvent('download')
  guest.once('dialog', (d) => d.accept())
  await guest.getByRole('button', { name: 'Remove from Transferio' }).first().click()
  await expect(guest.locator('.file-warning')).toHaveCount(0)
  const downloaded = await automatic
  expect((await readFile(await downloaded.path())).equals(file.buffer)).toBe(true)
  await downloaded.delete()
  await expect(guest.locator('.sheet .files li')).toHaveCount(100)
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await expect(page.locator('.file-warning')).toHaveCount(0)
  await guest.context().close()
})

test('FILE-010 | review and automatically download with keyboard in both themes', async ({
  page,
  browser,
}) => {
  const guest = await pair(page, browser)
  await auto(guest).uncheck()
  const file = { ...sample(103), name: 'a'.repeat(180) + '.bin' }
  const choose = page.getByRole('button', { name: 'Choose files' })
  const opened = page.waitForEvent('filechooser')
  await choose.press('Enter')
  await (await opened).setFiles(file)
  await expect(page.getByText('Waiting for acceptance')).toBeVisible()
  await expect(page.locator('.active-transfers bdi')).toHaveCount(1)
  await expect(choose).toBeFocused()
  await expect(choose).toHaveCSS('outline-style', 'solid')
  await checkThemes(page)
  await checkThemes(guest)
  const automatic = guest.waitForEvent('download')
  await accept(guest)
  const downloaded = await automatic
  expect((await readFile(await downloaded.path())).equals(file.buffer)).toBe(true)
  await downloaded.delete()
  await arrived(guest, 'Files')
  await expect(guest.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  await expect(guest.getByRole('status')).toContainText('File received')
  await expect(page.getByRole('status')).toContainText('File delivered')
  const open = guest.getByRole('button', { name: /^Open file/ })
  await open.press('Enter')
  await expect(guest.locator('.file-view')).toContainText('This format needs a compatible app')
  await guest.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await guest.context().close()
})

test('FILE-011 | drop, cancel, save locally and show a thumbnail with the full name', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    let cancel = true
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async ({ suggestedName }: { suggestedName: string }) => {
        if (cancel) {
          cancel = false
          throw new DOMException('Canceled', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getFileHandle(suggestedName, { create: true })
      },
    })
  })
  const guest = await pair(page, browser, true, true)
  await auto(page).uncheck()
  const name = 'a'.repeat(100) + '.png'
  const bytes = await guest.evaluate(async (name) => {
    const canvas = document.createElement('canvas')
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!)))
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([blob], name))
    document
      .querySelector('.drop-zone')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }))
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  }, name)
  await textTab(guest)
  await filesTab(guest)
  const button = page.getByRole('button', { name: 'Accept and save' })
  await button.click()
  await expect(guest.getByText('Waiting for acceptance')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('canceled')
  await button.click()
  await arrived(page, 'Files')
  await expect(page.getByRole('status')).toHaveText('File saved.')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.locator('.file-icon img')).toHaveJSProperty('naturalWidth', 300)
  await page.locator('.file-name bdi').hover()
  await expect(page.getByRole('tooltip')).toHaveText(name)
  await page.keyboard.press('Escape')
  await closeHistory(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Devices connected' })).toBeVisible({
    timeout: 45000,
  })
  await expect(auto(page)).not.toBeChecked()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openHistory(page, 'Files')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Save file' })).toHaveCount(0)
  const same = await page.evaluate(
    async ({ name, bytes }) => {
      const root = await navigator.storage.getDirectory()
      const saved = await (await root.getFileHandle(name)).getFile()
      const actual = new Uint8Array(await saved.arrayBuffer())
      await root.removeEntry(name)
      return actual.length === bytes.length && bytes.every((b, i) => b === actual[i])
    },
    { name, bytes }
  )
  expect(same).toBe(true)
  await guest.context().close()
})

test('FILE-004 | clean abandoned staging files without removing a live download', async ({
  page,
}) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const path = '/src/files/temporary.ts'
    const { temporaryDestination, sweepTemporary } = await import(path)
    const root = await navigator.storage.getDirectory()
    const live = await temporaryDestination('fixture')
    await live.stream.write(new Uint8Array([5, 6, 7]))
    await live.stream.close()
    const folder = await root.getDirectoryHandle('transferio-downloads')
    const old = crypto.randomUUID()
    await folder.getFileHandle(old, { create: true })
    await sweepTemporary()
    const copy = await live.read()
    const matched = new Uint8Array(await copy.arrayBuffer()).join(',') === '5,6,7'
    const orphanGone = await folder.getFileHandle(old).then(
      () => false,
      () => true
    )
    live.dispose()
    return { matched, orphanGone }
  })
  expect(result).toEqual({ matched: true, orphanGone: true })
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const folder = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle('transferio-downloads')
        return (await folder.keys().next()).done
      })
    )
    .toBe(true)
})

test('FILE-012 to FILE-014 | preview local files, browse Downloads and keep an open tab stable', async ({
  page,
  browser,
}) => {
  const guest = await pair(page, browser)
  await guest.evaluate(() => {
    Object.defineProperty(window, 'showOpenFilePicker', {
      configurable: true,
      value: async ({ startIn }: { startIn: string }) => {
        document.body.dataset.location = startIn
        return [{ name: 'local.txt', getFile: async () => new File(['local only'], 'local.txt') }]
      },
    })
  })
  const sampleText = '<img src="/unexpected">'
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.html', mimeType: 'text/html', buffer: Buffer.from(sampleText) })
  await arrived(guest, 'Files')
  await guest.getByRole('button', { name: /^Open file/ }).click()
  await expect(guest.locator('.file-view pre')).toHaveText(sampleText)
  await expect(guest.locator('.file-view img')).toHaveCount(0)
  await guest.keyboard.press('Escape')
  await expect(guest.getByRole('button', { name: /^Open file/ })).toBeFocused()
  const folder = guest.getByRole('button', { name: /^Open folder/ })
  await folder.press('Enter')
  await expect(guest.locator('body')).toHaveAttribute('data-location', 'downloads')
  await expect(guest.locator('.file-view pre')).toHaveText('local only')
  await guest.getByRole('button', { name: 'Close file' }).click()
  await expect(folder).toBeFocused()
  await guest.evaluate(() =>
    Object.defineProperty(window, 'showOpenFilePicker', { value: undefined })
  )
  await folder.click()
  await expect(guest.locator('.file-view')).toContainText('Show in folder')
  await guest.keyboard.press('Escape')
  await expect(folder).toBeFocused()
  await arrived(guest, 'Files')
  await textTab(page)
  await page.getByLabel('Message', { exact: true }).fill('new')
  await page.getByLabel('Message', { exact: true }).press('Control+Enter')
  await expect(guest.getByRole('tab', { name: 'Text (1)' })).toBeVisible()
  await arrived(guest, 'Files')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openHistory(page, 'Files')
  await expect(page.getByRole('button', { name: /^Locate file manually/ })).toBeVisible()
  await expect(page.getByText('No files received yet.')).toBeVisible()
  await page.getByRole('button', { name: /^Open file/ }).press('Enter')
  await expect(page.locator('.file-view pre')).toHaveText(sampleText)
  await guest.context().close()
})
