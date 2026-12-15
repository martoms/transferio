import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  envDir: false,
  plugins: [tailwindcss()],
  server: { host: '0.0.0.0' },
})
