import { fingerprint } from './crypto'
import { pause, type Role, type Snapshot, type Mailbox } from './signal'

// Wait for a complete description so that candidates travel only in the sealed envelope.
const local = async (pc: RTCPeerConnection, signal: AbortSignal) => {
  await pc.setLocalDescription()
  const end = Date.now() + 5000
  while (pc.iceGatheringState !== 'complete' && Date.now() < end) await pause(75, signal)
  return pc.localDescription!.sdp
}

export const connect = async (
  role: Role,
  mail: Mailbox,
  initial: Snapshot,
  signal: AbortSignal
) => {
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(30000)])
  const keys = await mail.keys(initial)
  timeout.throwIfAborted()
  const pc = new RTCPeerConnection({ iceServers: [] })
  signal.addEventListener('abort', () => pc.close(), { once: true })
  let channel: RTCDataChannel | undefined
  const pending: unknown[] = []
  const attach = (ch: RTCDataChannel) => {
    channel = ch
    ch.onmessage = (event) => {
      if (pending.length >= 3 || typeof event.data !== 'string' || event.data.length > 1024) {
        ch.close()
        return
      }
      pending.push(event.data)
    }
  }
  const host = role === 'host'
  if (host) attach(pc.createDataChannel('transferio', { ordered: true }))
  else
    pc.ondatachannel = (e) => {
      if (channel || e.channel.label !== 'transferio') {
        e.channel.close()
        return
      }
      attach(e.channel)
    }
  const remote = async (type: 'offer' | 'answer') => {
    let state = initial
    while (!state.box) {
      await pause(450, timeout)
      state = await mail.send('poll')
    }
    const sdp = await keys.open(type, state.box)
    fingerprint(sdp)
    await pc.setRemoteDescription({ type, sdp })
  }
  if (host) {
    await mail.send('offer', { box: await keys.seal('offer', await local(pc, timeout)) })
    await remote('answer')
  } else {
    await remote('offer')
    await mail.send('answer', { box: await keys.seal('answer', await local(pc, timeout)) })
  }
  const mine = fingerprint(pc.localDescription!.sdp)
  const other = fingerprint(pc.remoteDescription!.sdp)
  const binding = host ? mine + '/' + other : other + '/' + mine
  while (channel?.readyState !== 'open') {
    if (pc.connectionState === 'failed' || channel?.readyState === 'closed')
      throw new Error('No direct path')
    await pause(40, timeout)
  }
  return { channel, pc, binding, pending }
}
