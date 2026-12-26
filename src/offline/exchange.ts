import type { Role } from '../pairing/signal'
import { fingerprint } from '../pairing/crypto'
import { localDescription, pack, ttl, unpack, type Ticket } from './codes'

type Channel = {
  pc: RTCPeerConnection
  channel: RTCDataChannel
  binding: string
  pending: unknown[]
}
const consumed = new Map<string, number>()

export const exchange = (
  role: Role,
  signal: AbortSignal,
  connected: (r: Channel) => void,
  fail: () => void
) => {
  const host = role === 'host'
  const pc = new RTCPeerConnection({
    iceServers: [],
    bundlePolicy: 'max-bundle',
    iceCandidatePoolSize: 0,
  })
  let id = crypto.randomUUID().replaceAll('-', '')
  let until = Date.now() + ttl
  let started = false,
    applied = false,
    complete = false
  let timer = setTimeout(fail, ttl)
  const live = () => {
    signal.throwIfAborted()
    if (!complete && Date.now() >= until) throw Error('Offline code expired.')
  }
  const receive = (ch: RTCDataChannel) => {
    if (
      ch.label !== 'transferio' ||
      ch.protocol !== '' ||
      !ch.ordered ||
      ch.maxRetransmits !== null ||
      ch.maxPacketLifeTime !== null
    ) {
      ch.close()
      return
    }
    const ready = () => {
      if (complete || signal.aborted || Date.now() >= until) {
        ch.close()
        return
      }
      const l = pc.localDescription,
        r = pc.remoteDescription
      if (!l || !r) {
        fail()
        return
      }
      const a = fingerprint(l.sdp),
        b = fingerprint(r.sdp)
      complete = true
      clearTimeout(timer)
      connected({ pc, channel: ch, binding: host ? a + '/' + b : b + '/' + a, pending: [] })
    }
    if (ch.readyState === 'open') ready()
    else ch.onopen = ready
  }
  let acceptedChannel = false
  pc.ondatachannel = (e) => {
    if (host || acceptedChannel) {
      e.channel.close()
      return
    }
    acceptedChannel = true
    receive(e.channel)
  }
  pc.onconnectionstatechange = () => {
    if (!complete && !signal.aborted && pc.connectionState === 'failed') fail()
  }
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer)
      pc.close()
    },
    { once: true }
  )
  const description = async () => {
    await pc.setLocalDescription()
    live()
    if (pc.iceGatheringState !== 'complete') {
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(8000)])
      await new Promise<void>((ok, no) => {
        const cleanup = () => {
          pc.removeEventListener('icegatheringstatechange', on)
          timeout.removeEventListener('abort', abort)
        }
        const on = () => {
          if (pc.iceGatheringState === 'complete') {
            cleanup()
            ok()
          }
        }
        const abort = () => {
          cleanup()
          no(Error('Could not prepare network addresses.'))
        }
        if (timeout.aborted) {
          abort()
          return
        }
        pc.addEventListener('icegatheringstatechange', on)
        timeout.addEventListener('abort', abort, { once: true })
        on()
      })
    }
    live()
    return localDescription(pc.localDescription!.sdp)
  }
  return {
    matches(t: Ticket) {
      return (
        !applied &&
        !signal.aborted &&
        Date.now() < until &&
        (host
          ? started && t.type === 'answer' && t.id === id && t.until === until
          : t.type === 'offer')
      )
    },
    async offer() {
      live()
      if (!host || started) throw Error('Offer already used.')
      started = true
      receive(pc.createDataChannel('transferio', { ordered: true }))
      return pack({ type: 'offer', id, until, sdp: await description() })
    },
    async apply(raw: string) {
      live()
      const t = unpack(raw)
      if (
        applied ||
        (host
          ? !started || t.type !== 'answer' || t.id !== id || t.until !== until
          : t.type !== 'offer')
      )
        throw Error('This code does not match this pairing.')
      if (!host) {
        const now = Date.now()
        for (const [k, v] of consumed) if (v <= now) consumed.delete(k)
        if (consumed.has(t.id) || consumed.size >= 64)
          throw Error('Already used or too many invitations.')
        consumed.set(t.id, t.until)
        id = t.id
        until = t.until
        clearTimeout(timer)
        timer = setTimeout(fail, Math.max(1, until - now))
      }
      applied = true
      await pc.setRemoteDescription({ type: t.type, sdp: t.sdp })
      live()
      if (!host) return pack({ type: 'answer', id, until, sdp: await description() })
    },
  }
}
