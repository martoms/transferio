import { create } from 'zustand'
import { createFiles } from '../files/transfer'
import { history } from '../text/history'
import { handshake } from './handshake'
import { connect } from './rtc'
import {
  mailbox,
  pause,
  SetupError,
  type Entry,
  type Invitation,
  type Role,
  type Snapshot,
} from './signal'

interface State {
  noticeId?: number
  phase:
    'loading' | 'inviting' | 'connecting' | 'verify' | 'ready' | 'recovering' | 'ended' | 'error'
  status: string
  invitation?: Invitation
  digits?: string
  approved?: boolean
}
export const useSession = create<State>(() => ({ phase: 'loading', status: '' }))
const set = useSession.setState
export const announce = (status: string) =>
  set((s) => ({ status, noticeId: (s.noticeId ?? 0) + 1 }))
export const files = createFiles(announce)
type Transport = ReturnType<typeof handshake>
type Pair = {
  role: Role
  recovery?: string
  stop: AbortController
  wire?: Transport
  extend?: () => Promise<void>
}
let pair: Pair | undefined
export const approve = () => {
  void pair?.wire?.approve().catch(() => disconnect('Approval failed. Pair again.'))
}
export const extend = () => pair?.extend?.()
export const write = (data: unknown) => {
  if (useSession.getState().phase !== 'ready') return false
  try {
    return pair?.wire?.write(data) ?? false
  } catch {
    return false
  }
}
export const disconnect = (status = 'Disconnected.', phase: 'ended' | 'error' = 'ended') => {
  history.forget()
  files.end()
  const old = pair
  pair = undefined
  if (old) {
    try {
      old.wire?.leave()
    } catch {
      /* Already disconnected. */
    }
    old.recovery = undefined
    old.stop.abort()
  }
  set({ phase, status }, true)
}

const retry = (current: Pair) => {
  if (pair !== current || !current.recovery) return
  files.suspend()
  current.stop.abort()
  current.stop = new AbortController()
  current.wire = undefined
  set(
    {
      phase: 'recovering',
      status: 'Connection interrupted. Trying to reconnect the original tabs…',
    },
    true
  )
  const { signal } = current.stop
  void pause(3500, signal)
    .then(() => run(current))
    .catch(() => {})
}

const run = async (current: Pair, entry?: Entry) => {
  const {
    role,
    recovery,
    stop: { signal },
  } = current
  const live = () => pair === current && !signal.aborted
  const guard = (fn: () => void) => {
    if (live()) fn()
  }
  const lost = () =>
    guard(() =>
      current.recovery
        ? retry(current)
        : disconnect('No direct connection. Use a shared private network and retry.', 'error')
    )
  try {
    const mail = await mailbox(signal, entry, recovery)
    let snapshot = await mail.begin(role)
    if (role === 'host') {
      if (!recovery) {
        const show = (state: Snapshot) =>
          set({ phase: 'inviting', invitation: mail.invitation(state), status: '' })
        show(snapshot)
        current.extend = async () => {
          try {
            const updated = await mail.send('extend')
            if (live() && useSession.getState().phase === 'inviting') {
              show(updated)
              announce('Invitation extended by two minutes.')
            }
          } catch {
            guard(() => announce('Unable to extend this invitation.'))
          }
        }
      }
      while (!snapshot.peer) {
        await pause(recovery ? 900 : 1100, signal)
        snapshot = await mail.send('poll')
      }
      current.extend = undefined
    }
    signal.throwIfAborted()
    if (!recovery) set({ phase: 'connecting', status: 'Establishing a direct connection…' }, true)
    const { channel, pc, binding, pending } = await connect(role, mail, snapshot, signal)
    signal.throwIfAborted()
    mail.close()
    let interrupted: ReturnType<typeof setTimeout> | undefined
    let deadline: ReturnType<typeof setTimeout> | undefined = setTimeout(lost, 20000)
    const clearDeadline = () => {
      clearTimeout(deadline)
      deadline = undefined
    }
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(interrupted)
        clearDeadline()
      },
      { once: true }
    )
    channel.onclose = lost
    pc.onconnectionstatechange = () =>
      guard(() => {
        if (pc.connectionState === 'failed') lost()
        else if (pc.connectionState === 'disconnected') {
          if (current.recovery)
            set({ phase: 'recovering', status: 'Waiting for the connection to return…' })
          clearTimeout(interrupted)
          interrupted = setTimeout(lost, 8000)
        } else if (pc.connectionState === 'connected') {
          clearTimeout(interrupted)
          if (current.recovery && current.wire === wire && !deadline)
            set({ phase: 'ready', status: 'Connected.' })
        }
      })
    const wire = handshake(
      role,
      binding,
      (raw) => {
        if (signal.aborted || channel.readyState !== 'open' || channel.bufferedAmount > 512000)
          throw new Error('Channel unavailable')
        channel.send(raw)
      },
      {
        verify: (digits) =>
          guard(() => {
            clearDeadline()
            set({
              phase: 'verify',
              status: 'Compare the six digits on both devices.',
              digits,
              approved: false,
            })
          }),
        waiting: (local) =>
          guard(() =>
            set(
              local
                ? { approved: true, status: 'Waiting for the other device to confirm…' }
                : { status: 'Other device confirmed. Check the digits before approving.' }
            )
          ),
        provisional: (key) =>
          guard(() => {
            // A lost final proof can be retried, but never unlocks content.
            current.recovery = key
            deadline = setTimeout(lost, 20000)
          }),
        connected: (key) =>
          guard(() => {
            clearDeadline()
            current.recovery = key
            set(
              { phase: 'ready', status: recovery ? 'Reconnected.' : 'Both devices confirmed.' },
              true
            )
            // A failed control write could strand a partial file. Renegotiate
            // with the same peer and reconcile the active offer on both tabs.
            files.connect((packet) => {
              if (live() && !write(packet)) lost()
            })
          }),
        ended: () => guard(() => disconnect('The other device ended the connection.')),
        receive: (packet) =>
          guard(() => {
            if (
              typeof packet === 'object' &&
              packet &&
              'type' in packet &&
              typeof packet.type === 'string' &&
              packet.type.startsWith('file')
            ) {
              void files.receive(packet)
              return
            }
            const update = history.receive(packet, write)
            if (update) announce(update)
          }),
      },
      recovery
    )
    current.wire = wire
    let chain = wire.start()
    const fail = () => guard(() => disconnect('Verification failed. Pair again.', 'error'))
    const enqueue = (data: unknown) => {
      chain = chain.then(() => (live() ? wire.receive(data) : undefined)).catch(fail)
    }
    channel.onmessage = (event) => enqueue(event.data)
    for (const data of pending) enqueue(data)
    await chain
  } catch (error) {
    if (!live()) return
    if (recovery) retry(current)
    else
      disconnect(
        error instanceof SetupError
          ? error.message
          : 'Could not connect. Check your internet and use a shared private network.',
        'error'
      )
  }
}

export const begin = (entry?: Entry, replacing = false) => {
  const { items, draft } = history.useHistory.getState()
  const hasContent = items.length || draft || files.hasItems()
  if (
    hasContent &&
    !window.confirm('Start a new pairing and discard this tab’s files, messages and draft?')
  )
    return
  if (
    replacing &&
    !hasContent &&
    !window.confirm('End the current pairing and join another device?')
  )
    return
  history.reset()
  files.reset()
  disconnect()
  if (!window.isSecureContext || !crypto.subtle || !window.RTCPeerConnection) {
    disconnect('Use HTTPS or localhost in a browser that supports WebRTC.', 'error')
    return
  }
  pair = { role: entry ? 'guest' : 'host', stop: new AbortController() }
  set(
    {
      phase: entry ? 'connecting' : 'loading',
      status: entry ? 'Joining the other device…' : 'Preparing your invitation…',
    },
    true
  )
  void run(pair, entry)
}
