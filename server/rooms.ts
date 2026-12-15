import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { Store } from './store.js'

const digest = (text: string) => createHash('sha256').update(text).digest('base64url')
const opaque = z.string().regex(/^[A-Za-z0-9_-]+$/)
const key = opaque.length(43)
const base = { room: key, token: key }
const client = { ...base, publicKey: opaque.length(87) }
const box = opaque.min(40).max(32000)
export const requestSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...client, action: z.literal('open') }),
  z.strictObject({
    ...client,
    action: z.literal('claim'),
    via: z.enum(['code', 'link', 'resume']),
  }),
  z.strictObject({ ...base, action: z.enum(['poll', 'extend', 'close']) }),
  z.strictObject({ ...base, action: z.enum(['offer', 'answer']), box }),
])
type Request = z.infer<typeof requestSchema>
interface Room {
  owner: string
  hostKey: string
  expires: number
  extensions: number
  guest?: string
  guestKey?: string
  via?: 'code' | 'link' | 'resume'
  offer?: string
  answer?: string
}
export type Reply = {
  expires: number
  extensions: number
  peer?: string
  via?: Room['via']
  box?: string
}
const unavailable = { status: 409 }
export const processSignal = async (
  store: Store,
  source: string,
  body: unknown,
  now = Date.now
) => {
  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) return { status: 400 }
  const message: Request = parsed.data
  const { action, room, token } = message
  const group = action === 'claim' ? 'claim' : action === 'open' ? 'open' : 'control'
  if (
    !(await store.take(
      'transferio:limit:' + group + ':' + digest(source),
      group === 'control' ? 600 : 20
    ))
  )
    return { status: 429 }
  const id = 'transferio:room:' + room
  const previous = await store.read(id)
  const time = now()
  let state: Room
  const auth = digest(token)
  if (message.action === 'open') {
    if (previous) return unavailable
    state = { owner: auth, hostKey: message.publicKey, expires: time + 120000, extensions: 0 }
  } else {
    if (!previous) return unavailable
    state = JSON.parse(previous)
    if (state.expires <= time) return unavailable
    const host = auth === state.owner
    if (message.action === 'claim') {
      if (host || state.guest) return unavailable
      state.guest = auth
      state.guestKey = message.publicKey
      state.via = message.via
      state.expires = time + 90000
    } else {
      if (!host && state.guest !== auth) return unavailable
      if (action === 'close') {
        return { status: (await store.swap(id, previous, null, 0)) ? 200 : 409 }
      }
      if (action === 'extend') {
        if (!host || state.guest || state.extensions >= 10) return unavailable
        state.extensions++
        state.expires += 120000
      }
      if (message.action === 'offer' || message.action === 'answer') {
        if (
          !state.guest ||
          (message.action === 'offer' ? !host || state.offer : host || !state.offer || state.answer)
        )
          return unavailable
        state[message.action] = message.box
      }
    }
  }
  if (action !== 'poll' && !(await store.swap(id, previous, JSON.stringify(state), state.expires)))
    return unavailable
  const host = auth === state.owner
  const response: Reply = {
    expires: state.expires - time,
    extensions: state.extensions,
    peer: host ? state.guestKey : state.hostKey,
    via: state.via,
    box: host ? state.answer : state.offer,
  }
  return { status: 200, response }
}
