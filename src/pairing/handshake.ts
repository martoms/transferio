import { z } from 'zod'
import { digest, digits, fresh, proof } from './crypto'
import type { Role } from './signal'

const value = z.string().regex(/^[\w-]{43}$/)
const control = z.strictObject({
  v: z.literal(1),
  type: z.enum(['commit', 'reveal', 'approve', 'proof']),
  value,
})
const leave = z.strictObject({ v: z.literal(1), type: z.literal('leave') })

export interface Events {
  provisional?: (key: string) => void
  verify: (digits: string) => void
  waiting: (local: boolean) => void
  connected: (key: string) => void
  ended: () => void
  receive: (packet: unknown) => void
}

// Control records and user data share an ordered channel, so serialize async verification as well.
export const handshake = (
  role: Role,
  binding: string,
  send: (packet: string) => void,
  events: Events,
  recovery?: string
) => {
  const nonce = fresh()
  const other = role === 'host' ? 'guest' : 'host'
  const ordered = (mine: string, theirs: string) =>
    role === 'host' ? mine + '/' + theirs : theirs + '/' + mine
  let step: 'commit' | 'reveal' | 'approve' | 'proof' | 'ready' | 'closed' = 'commit'
  let commitment = ''
  let transcript = ''
  let mine = ''
  let theirs = ''
  let sessionKey = recovery
  let settling: Promise<void> | undefined
  const emit = (type: string, value?: string) => send(JSON.stringify({ v: 1, type, value }))
  const start = async () => emit('commit', await digest(role + '/' + binding + '/' + nonce))
  const complete = async () => {
    if (!mine || !theirs || step !== 'approve') return
    step = 'proof'
    settling = (async () => {
      sessionKey = await digest('session/' + transcript + '/' + ordered(mine, theirs))
      events.provisional?.(sessionKey)
      emit('proof', await proof(sessionKey, role + '/' + transcript))
    })()
    await settling
  }
  const approve = async () => {
    if (step !== 'approve' || mine) return
    mine = fresh()
    emit('approve', mine)
    events.waiting(true)
    await complete()
  }
  const receive = async (raw: unknown) => {
    if (step === 'closed') return
    if (typeof raw !== 'string' || raw.length > 65536) throw new Error('Invalid frame')
    const packet: unknown = JSON.parse(raw)
    if (leave.safeParse(packet).success) {
      step = 'closed'
      events.ended()
      return
    }
    if (step === 'ready') {
      events.receive(packet)
      return
    }
    const frame = control.safeParse(packet)
    // Never queue unapproved content for later delivery.
    if (!frame.success) return
    const { type, value } = frame.data
    if (type !== step) throw new Error('Wrong handshake order')
    switch (type) {
      case 'commit':
        commitment = value
        step = 'reveal'
        emit('reveal', nonce)
        break
      case 'reveal':
        if (commitment !== (await digest(other + '/' + binding + '/' + value)))
          throw new Error('Wrong peer commitment')
        transcript = binding + '/' + ordered(nonce, value)
        if (recovery) {
          step = 'proof'
          emit('proof', await proof(recovery, role + '/' + transcript))
        } else {
          const code = await digits(transcript)
          step = 'approve'
          events.verify(code)
        }
        break
      case 'approve':
        if (theirs) throw new Error('Duplicate approval')
        theirs = value
        events.waiting(false)
        await complete()
        break
      case 'proof':
        await settling
        if (!sessionKey || value !== (await proof(sessionKey, other + '/' + transcript)))
          throw new Error('Continuity failed')
        step = 'ready'
        events.connected(sessionKey)
    }
  }
  return {
    start,
    approve,
    receive,
    write: (data: unknown) => {
      if (step !== 'ready') return false
      send(JSON.stringify(data))
      return true
    },
    leave: () => {
      step = 'closed'
      emit('leave')
    },
  }
}
