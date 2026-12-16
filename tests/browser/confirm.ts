import { expect, type Page } from '@playwright/test'

export const confirmCode = async (host: Page, guest: Page) => {
  const digits = host.getByLabel('Verification digits')
  await expect(digits).toBeVisible()
  await expect(host.getByRole('button', { name: 'Codes match' })).toHaveCount(0)
  const input = guest.getByRole('textbox', { name: 'Verification digits' })
  await expect(input).toBeVisible()
  expect(
    (await host.locator('.check-label').innerText()) ===
      (await guest.locator('.check-label').innerText())
  ).toBe(true)
  await input.fill(await digits.innerText())
  await input.press('Enter')
}
