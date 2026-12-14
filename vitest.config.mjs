import { defineConfig } from 'vitest/config'

export default defineConfig({
  envDir: false,
  test: {
    include: ['tests/**/*.test.{mjs,ts,tsx}'],
    environment: 'node',
    bail: 1,
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 30_000,
  },
})
