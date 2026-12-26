import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, it, expect, vi } from 'vitest'

const script = readFileSync(new URL('../../tools/shell-worker.js', import.meta.url), 'utf8')
  .replace("'__VERSION__'", "'test'")
  .replace("['__FILES__']", "['/index.html','/favicon.svg']")

function worker() {
  const origin = 'https://transferio.example'
  const handlers = {}
  const self = {
    location: { origin },
    addEventListener: (name, fn) => {
      handlers[name] = fn
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  }
  const addAll = vi.fn()
  const cache = {
    open: vi.fn(async () => ({ addAll, match: async (path) => path })),
    keys: async () => ['other-app', 'transferio-app-shell-v1:old', 'transferio-app-shell-v1:test'],
    delete: vi.fn(),
  }
  class LocalRequest extends Request {
    constructor(path, options) {
      super(new URL(path, origin), options)
    }
  }
  vm.runInNewContext(script, { self, caches: cache, Request: LocalRequest, URL, fetch })
  return { handlers, self, cache, addAll, origin }
}

describe('public shell cache', () => {
  it('installs credentialless static assets and leaves open transfers on their current worker', async () => {
    const { handlers, self, cache, addAll } = worker()
    let done
    handlers.install({
      waitUntil: (p) => {
        done = p
      },
    })
    await done
    expect(
      addAll.mock.calls[0][0].map((r) => [new URL(r.url).pathname, r.credentials, r.redirect])
    ).toEqual([
      ['/index.html', 'omit', 'error'],
      ['/favicon.svg', 'omit', 'error'],
    ])
    expect(self.skipWaiting).not.toHaveBeenCalled()
    expect(self.clients.claim).not.toHaveBeenCalled()
    handlers.activate({
      waitUntil: (p) => {
        done = p
      },
    })
    await done
    expect(cache.delete.mock.calls).toEqual([['transferio-app-shell-v1:old']])
    expect(self.clients.claim).toHaveBeenCalledTimes(1)
  })

  it('never intercepts API, files, other origins, authenticated, ranged, query or write requests', () => {
    const { handlers, origin } = worker()
    for (const [url, options] of [
      [origin + '/api/signal', {}],
      [origin + '/file/private', {}],
      ['https://other.example/favicon.svg', {}],
      [origin + '/favicon.svg?invite=test', {}],
      [origin + '/favicon.svg', { method: 'POST' }],
      [origin + '/favicon.svg', { headers: { Authorization: 'synthetic' } }],
      [origin + '/favicon.svg', { headers: { Range: 'bytes=0-5' } }],
    ]) {
      const respondWith = vi.fn()
      handlers.fetch({ request: new Request(url, options), respondWith })
      expect(respondWith).not.toHaveBeenCalled()
    }
  })
})
