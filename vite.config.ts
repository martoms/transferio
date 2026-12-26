import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { serve } from './server/http.ts'
import { memoryStore } from './server/store.ts'

export default defineConfig(({ mode }) => ({
  envDir: false,
  build: { license: { fileName: 'third-party-licenses.md' } },
  cacheDir: mode === 'acceptance' ? 'node_modules/.vite-acceptance' : undefined,
  plugins: [
    tailwindcss(),
    {
      name: 'local-signaling',
      configurePreviewServer(server) {
        // Only the loopback acceptance preview gets synthetic, in-memory signaling.
        if (mode !== 'acceptance' || server.config.preview.host !== '127.0.0.1') return
        const store = memoryStore()
        server.middlewares.use('/api/signal', (req, res) =>
          serve(req, res, store, req.socket.remoteAddress ?? 'local')
        )
      },
      configureServer(server) {
        const store = memoryStore()
        server.middlewares.use('/api/signal', (req, res) => {
          const source = req.socket.remoteAddress ?? 'local'
          // Isolate local acceptance suites without changing their admission limits.
          const suite = req.headers['x-transferio-suite']
          const isolated =
            mode === 'acceptance' &&
            source === '127.0.0.1' &&
            (suite === 'files' ||
              suite === 'file-guest' ||
              suite === 'invitation' ||
              suite === 'reload')
          return serve(req, res, store, isolated ? 'local-' + suite : source)
        })
      },
    },
  ],
  server: { host: '0.0.0.0', hmr: mode === 'acceptance' ? false : undefined },
}))
