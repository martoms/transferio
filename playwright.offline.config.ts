import { defineConfig } from '@playwright/test'
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'
export default defineConfig({
  testDir: './tests/offline-browser',
  workers: 1,
  forbidOnly: true,
  timeout: 90000,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4199', trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: 'pnpm exec vite preview --host 127.0.0.1 --port 4199 --strictPort',
    url: 'http://127.0.0.1:4199',
    reuseExistingServer: false,
  },
})
