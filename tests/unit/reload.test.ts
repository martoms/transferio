import { afterEach, expect, test, vi } from 'vitest'
import { fresh } from '../../src/pairing/crypto'
import { saveReload, takeReload } from '../../src/pairing/reload'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const setup = () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key),
    removeItem: (key: string) => storage.delete(key),
  })
  const saved = {
    role: 'guest' as const,
    recovery: fresh(),
    history: { items: [], draft: 'sample', received: [] },
    files: {
      secret: fresh(),
      completed: [],
      received: [],
      sent: [],
      staged: [],
      queue: [],
      pending: 0,
    },
  }
  expect(saveReload(saved)).toBe(true)
  return storage
}

test('PRIV-001 | consume once and discard a snapshot on ordinary navigation', () => {
  setup()
  expect(takeReload(true)?.history.draft).toBe('sample')
  expect(takeReload(true)).toBeUndefined()
  setup()
  expect(takeReload(false)).toBeUndefined()
  expect(takeReload(true)).toBeUndefined()
})

test('NET-004 | expired, malformed and unavailable storage never restore trust', () => {
  const saved = setup()
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 120001)
  expect(takeReload(true)).toBeUndefined()
  expect(saved.size).toBe(0)
  const invalid = setup()
  for (const key of invalid.keys()) invalid.set(key, '{}')
  expect(takeReload(true)).toBeUndefined()
  expect(invalid.size).toBe(0)
  vi.stubGlobal('sessionStorage', undefined)
  expect(takeReload(true)).toBeUndefined()
})
