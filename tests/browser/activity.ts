import type { Page } from '@playwright/test'

export const textTab = (page: Page) => page.getByRole('tab', { name: 'Text', exact: true }).click()
export const filesTab = (page: Page) =>
  page.getByRole('tab', { name: 'Files', exact: true }).click()
export const openHistory = async (page: Page, section: 'Files' | 'Text') => {
  await page.getByRole('button', { name: /^History,/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('tab', { name: new RegExp('^' + section) })
    .click()
}
export const closeHistory = (page: Page) =>
  page.getByRole('button', { name: 'Close history' }).click()
export const useDownloads = (page: Page) =>
  page.addInitScript(() =>
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true })
  )
export const accept = (page: Page) =>
  page.getByRole('button', { name: 'Accept and download' }).click({ timeout: 45000 })
