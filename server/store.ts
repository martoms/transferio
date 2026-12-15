type Entry = { value: string; expires: number }
export interface Store {
  read(key: string): Promise<string | null>
  swap(key: string, previous: string | null, next: string | null, expires: number): Promise<boolean>
  take(key: string, limit: number): Promise<boolean>
}

// Development and synthetic tests only. Production uses a shared atomic store.
export const memoryStore = (now = Date.now): Store => {
  const entries = new Map<string, Entry>()
  const current = (key: string) => {
    const row = entries.get(key)
    if (row && row.expires > now()) return row
    entries.delete(key)
  }
  return {
    async read(key) {
      return current(key)?.value ?? null
    },
    async swap(key, previous, next, expires) {
      if ((current(key)?.value ?? null) !== previous) return false
      if (next === null) entries.delete(key)
      else entries.set(key, { value: next, expires })
      return true
    },
    async take(key, limit) {
      for (const name of entries.keys()) current(name)
      const old = current(key)
      const count = Number(old?.value ?? 0) + 1
      entries.set(key, { value: String(count), expires: old?.expires ?? now() + 60_000 })
      return count <= limit
    },
  }
}

// Redis checks the prior serialized value and its TTL in a single operation.
// A stale client cannot recreate or overwrite another guest's claim.
const cas = `
local old = redis.call('GET', KEYS[1]) or ''
if old ~= ARGV[1] then return 0 end
if ARGV[2] == '' then redis.call('DEL', KEYS[1])
else redis.call('SET', KEYS[1], ARGV[2], 'PXAT', ARGV[3]) end
return 1`
const rate = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], 60) end
return count`

export const redisStore = (url: string, token: string): Store => {
  const command = async (...args: (string | number)[]) => {
    if (!url.startsWith('https://') || !token) throw new Error('Storage unavailable')
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error('Storage unavailable')
    const result = await response.json()
    if (result.error || !('result' in result)) throw new Error('Storage unavailable')
    return result.result
  }
  return {
    read: (key) => command('GET', key),
    swap: async (key, previous, next, expires) =>
      (await command('EVAL', cas, 1, key, previous ?? '', next ?? '', expires)) === 1,
    take: async (key, limit) => (await command('EVAL', rate, 1, key)) <= limit,
  }
}
