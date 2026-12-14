import { z } from 'zod'
import { digest, ephemeral, fresh, newCode } from './crypto'

export type Role = 'host' | 'guest'
export type Invitation = { code: string; link: string; expires: number; extensions: number }
type Via = 'code' | 'link' | 'resume'
export interface Entry {
  code: string
  key?: string
}
export const parseEntry = (input: string): Entry | undefined => {
  const code = input.replace(/\s/g, '')
  if (/^\d{8}$/.test(code)) return { code }
  try {
    const url = new URL(input, location.origin)
    const match = /^#join=(\d{8})\.([\w-]{43})$/.exec(url.hash)
    if (url.origin === location.origin && url.pathname === '/' && match)
      return { code: match[1], key: match[2] }
  } catch {
    /* Invalid pasted link. */
  }
}

const response = z.object({
  expires: z.number().positive(),
  extensions: z.number().int().min(0).max(10),
  peer: z.string().length(87).optional(),
  via: z.enum(['link', 'code', 'resume']).optional(),
  box: z.string().max(32000).optional(),
})
export type Snapshot = z.infer<typeof response>
export class SetupError extends Error {}
export const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const stop = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, ms)
    signal.addEventListener('abort', stop, { once: true })
  })

export const mailbox = async (signal: AbortSignal, entry?: Entry, recovery?: string) => {
  const code = entry?.code ?? newCode()
  const secret = recovery ?? entry?.key ?? fresh()
  const room = await digest(recovery ? 'resume/' + recovery : 'pair/' + code)
  const token = fresh()
  const { publicKey, agree } = await ephemeral()
  let active = false
  const post = async (data: Record<string, string>, closing = false) => {
    const request = await fetch('/api/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      keepalive: closing,
      body: JSON.stringify({ room, token, ...data }),
      signal: closing
        ? AbortSignal.timeout(3000)
        : AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    })
    if (request.status === 429)
      throw new SetupError('Too many attempts. Wait a minute and try again.')
    if (!request.ok)
      throw new SetupError(
        request.status === 409
          ? 'Invitation expired or already in use. Get a new code.'
          : 'Pairing is unavailable. Check your internet connection and retry.'
      )
    if (closing) return
    return response.parse(await request.json())
  }
  const close = () => {
    if (!active) return
    active = false
    void post({ action: 'close' }, true).catch(() => {})
  }
  signal.throwIfAborted()
  signal.addEventListener('abort', close, { once: true })
  const send = async (action: string, extra: Record<string, string> = {}) => {
    const snapshot = (await post({ action, ...extra }))!
    active = true
    if (signal.aborted) {
      close()
      signal.throwIfAborted()
    }
    return snapshot
  }
  const via: Via = recovery ? 'resume' : entry?.key ? 'link' : 'code'
  return {
    begin: (role: Role) =>
      role === 'host' ? send('open', { publicKey }) : send('claim', { publicKey, via }),
    invitation: (state: Snapshot): Invitation => ({
      code,
      link: location.origin + '/#join=' + code + '.' + secret,
      expires: Date.now() + state.expires,
      extensions: state.extensions,
    }),
    async keys(snapshot: Snapshot) {
      if (
        !snapshot.peer ||
        !snapshot.via ||
        (entry && via !== snapshot.via) ||
        Boolean(recovery) !== (snapshot.via === 'resume')
      )
        throw new Error('Invalid setup')
      return agree(snapshot.peer, room, snapshot.via === 'code' ? '' : secret)
    },
    send,
    close,
  }
}
export type Mailbox = Awaited<ReturnType<typeof mailbox>>
