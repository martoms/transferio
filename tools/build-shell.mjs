import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Enumerate Vite's public assets at build time, never a running user's requests.
const assets = readdirSync('dist/assets')
  .filter((name) => /^[\w.-]+\.(js|css|woff2)$/.test(name))
  .sort()
const files = [
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/transferio-192.png',
  '/icons/transferio-512.png',
  '/icons/transferio-maskable-512.png',
  '/icons/apple-touch-icon.png',
  ...assets.map((name) => '/assets/' + name),
]
const template = readFileSync('tools/shell-worker.js', 'utf8')
const hash = createHash('sha256').update(template)
for (const file of files) hash.update(file).update(readFileSync(join('dist', file)))
writeFileSync(
  'dist/sw.js',
  template
    .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 20)))
    .replace("['__FILES__']", JSON.stringify(files))
)
