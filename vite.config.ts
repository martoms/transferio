import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { serve } from './server/http.ts'
import { memoryStore } from './server/store.ts'

export default defineConfig(({ mode }) => ({
  envDir: false,
  cacheDir: mode === 'acceptance' ? 'node_modules/.vite-acceptance' : undefined,
  plugins: [
    tailwindcss(),
    {
      name: 'local-signaling',
      configureServer(server) {
        const store = memoryStore()
        server.middlewares.use('/api/signal', (req, res) => {
          const source = req.socket.remoteAddress ?? 'local'
          // Keep the file suite on its own simulated client in local acceptance runs.
          // The same admission limits apply to both groups.
          const files =
            mode === 'acceptance' &&
            source === '127.0.0.1' &&
            req.headers['x-transferio-suite'] === 'files'
          return serve(req, res, store, files ? 'local-files' : source)
        })
      },
    },
  ],
  server: { host: '0.0.0.0', hmr: mode === 'acceptance' ? false : undefined },
}))
