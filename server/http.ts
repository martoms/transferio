import type { IncomingMessage, ServerResponse } from 'node:http'
import { processSignal } from './rooms.js'
import type { Store } from './store.js'

const read = async (req: IncomingMessage & { body?: unknown }) => {
  const limit = 36_000
  if (Number(req.headers['content-length']) > limit) return
  if (req.body !== undefined)
    return Buffer.byteLength(JSON.stringify(req.body)) <= limit ? req.body : undefined
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) return
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    return
  }
}

export const serve = async (
  req: IncomingMessage,
  res: ServerResponse,
  store: Store,
  source: string
) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  const reply = (status: number, data?: unknown) => {
    res.statusCode = status
    res.end(JSON.stringify(data ?? {}))
  }
  try {
    if (req.method !== 'POST') return reply(405)
    if (
      req.headers['content-type']?.split(';')[0] !== 'application/json' ||
      req.headers['sec-fetch-site'] === 'cross-site'
    )
      return reply(403)
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
      return reply(403)
    const result = await processSignal(store, source, await read(req))
    reply(result.status, 'response' in result ? result.response : undefined)
  } catch {
    reply(503)
  }
}
