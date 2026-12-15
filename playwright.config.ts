import { defineConfig } from '@playwright/test'

process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  maxFailures: 1,
  forbidOnly: true,
  timeout: 90_000,
  expect: { timeout: 25_000 },
  reporter: 'list',
  // Even test invitations must stay out of artifacts.
  use: { baseURL: 'http://127.0.0.1:4178', trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command:
      'pnpm exec vite --host 0.0.0.0 --port 4178 --strictPort --mode acceptance --bypass-lock',
    port: 4178,
    reuseExistingServer: false,
  },
})
