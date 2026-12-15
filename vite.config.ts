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
        server.middlewares.use('/api/signal', (req, res) =>
          serve(req, res, store, req.socket.remoteAddress ?? 'local')
        )
      },
    },
  ],
  server: { host: '0.0.0.0', hmr: mode === 'acceptance' ? false : undefined },
}))
