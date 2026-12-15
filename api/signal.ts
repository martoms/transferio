import type { IncomingMessage, ServerResponse } from 'node:http'
import { serve } from '../server/http.js'
import { redisStore } from '../server/store.js'

const store = redisStore(
  process.env.UPSTASH_REDIS_REST_URL ?? '',
  process.env.UPSTASH_REDIS_REST_TOKEN ?? ''
)
export default async (req: IncomingMessage, res: ServerResponse) => {
  const client = req.headers['x-vercel-forwarded-for']
  await serve(
    req,
    res,
    store,
    typeof client === 'string'
      ? client.split(',')[0].trim()
      : (req.socket.remoteAddress ?? 'unknown')
  )
}
