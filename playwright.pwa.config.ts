import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: ['pwa/*.spec.ts', 'browser/transfer.spec.ts', 'browser/files.spec.ts'],
  grep: /Scan QR camera|branded install|scan, confirm on phone and copy|send immediately and receive automatically in both directions/,
  forbidOnly: true,
  workers: 1,
  maxFailures: 1,
  timeout: 90_000,
  expect: { timeout: 25_000 },
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4197', trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: 'pnpm exec vite preview --mode acceptance --host 127.0.0.1 --port 4197 --strictPort',
    port: 4197,
    reuseExistingServer: false,
  },
})
