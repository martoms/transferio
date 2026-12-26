import { requestDownload } from '../files/destination'
import { create } from 'zustand'
import { createFiles } from '../files/transfer'
import { fileCheckpoint } from '../files/checkpoint'
import type { CacheStatus } from '../files/cache'
import { clearReload, saveReload, takeReload } from './reload'
import { history, showArrival, usePanel } from '../text/history'
import { exchange } from '../offline/exchange'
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
  check?: string
  host?: boolean
  typed?: boolean
  missingFiles?: boolean
  cacheStatus?: CacheStatus
  approved?: boolean
}
export const useSession = create<State>(() => ({ phase: 'loading', status: '' }))
const set = useSession.setState
const showCacheStatus = (cacheStatus: CacheStatus) => set({ cacheStatus })
export const announce = (status: string) =>
  set((s) => ({ status, noticeId: (s.noticeId ?? 0) + 1 }))
export const files = createFiles(announce, requestDownload, () => showArrival('files'))
type Transport = ReturnType<typeof handshake>
type Pair = {
  offline?: boolean
  role: Role
  recovery?: string
  checkpoint?: ReturnType<typeof fileCheckpoint>
  stop: AbortController
  wire?: Transport
  extend?: () => Promise<void>
}
let pair: Pair | undefined
export const approve = (pin?: string) => {
  const current = pair
  void current?.wire?.approve(pin).catch(() => {
    if (pair === current) disconnect('Approval failed. Pair again.')
  })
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
  clearReload()
  pair?.checkpoint?.close()
  history.forget()
  files.end()
  usePanel.setState({ section: undefined })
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
      missingFiles: useSession.getState().missingFiles,
      cacheStatus: useSession.getState().cacheStatus,
      status: 'Connection interrupted. Trying to reconnect the original tabs…',
    },
    true
  )
  const { signal } = current.stop
  void pause(3500, signal)
    .then(() => run(current))
    .catch(() => {})
}

const bind = async (
  current: Pair,
  { channel, pc, binding, pending }: Awaited<ReturnType<typeof connect>>,
  typed: boolean
) => {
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
  const host = role === 'host'
  const wire = handshake(
    role,
    binding,
    (raw) => {
      if (signal.aborted || channel.readyState !== 'open' || channel.bufferedAmount > 512000)
        throw new Error('Channel unavailable')
      channel.send(raw)
    },
    {
      verify: (digits, check) =>
        guard(() => {
          clearDeadline()
          if (typed || current.offline)
            deadline = setTimeout(
              () => guard(() => disconnect('Verification expired. Pair again.', 'error')),
              120000
            )
          set({
            phase: 'verify',
            status: host
              ? 'Waiting for your other device…'
              : typed
                ? 'The digits expire in two minutes.'
                : '',
            host,
            typed,
            check,
            digits,
            approved: false,
          })
        }),
      waiting: (local) =>
        guard(() => {
          if (host && !local && !current.offline) approve()
          if (local) set({ approved: true, status: 'Finishing verification…' })
        }),
      provisional: (key) =>
        guard(() => {
          // A lost final proof can be retried, but never unlocks content.
          if (!current.offline) current.recovery = key
          clearDeadline()
          deadline = setTimeout(lost, 20000)
        }),
      connected: (key) =>
        guard(() => {
          clearDeadline()
          if (!current.offline) {
            current.recovery = key
            current.checkpoint ??= fileCheckpoint(files, showCacheStatus)
          }
          set(
            {
              phase: 'ready',
              cacheStatus: useSession.getState().cacheStatus,
              missingFiles: useSession.getState().missingFiles,
              status: recovery ? 'Reconnected.' : 'Connection verified.',
            },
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
    recovery,
    typed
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
    await bind(current, { channel, pc, binding, pending }, snapshot.via === 'code')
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

export function enterOffline() {
  const active = useSession.getState().phase
  const { items, draft } = history.useHistory.getState()
  if (
    (active === 'ready' ||
      active === 'verify' ||
      active === 'recovering' ||
      items.length ||
      draft ||
      files.hasItems()) &&
    !window.confirm('Switch to offline pairing and discard this session?')
  ) {
    window.history.replaceState(null, '', location.pathname)
    return
  }
  history.reset()
  files.reset()
  disconnect('')
}
export const startOffline = (role: Role) => {
  if (location.hash !== '#offline' || !window.isSecureContext || !window.RTCPeerConnection)
    throw Error('Offline unavailable')
  disconnect()
  const current: Pair = { role, offline: true, stop: new AbortController() }
  pair = current
  const failed = () => {
    if (pair === current)
      disconnect(
        'Offline connection failed or expired. Use the same private network and start again.',
        'error'
      )
  }
  return exchange(
    role,
    current.stop.signal,
    (connection) => {
      if (pair === current) void bind(current, connection, false).catch(failed)
    },
    failed
  )
}

export const begin = (entry?: Entry, replacing = false, confirmed = false) => {
  const { items, draft } = history.useHistory.getState()
  const hasContent = items.length || draft || files.hasItems()
  if (
    !confirmed &&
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
  if (location.hash === '#offline') return
  if (!window.isSecureContext || !crypto.subtle || !window.RTCPeerConnection) {
    disconnect('Use HTTPS or localhost in a browser that supports WebRTC.', 'error')
    return
  }
  if (navigator.onLine === false) {
    disconnect(
      'You are offline. Choose Pair offline instead to connect on the same network, or reconnect to the internet for an online invitation.',
      'error'
    )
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

export const startOver = () => {
  if (
    window.confirm(
      'Start over? This disconnects both devices and clears messages, drafts and files from this tab.'
    )
  ) {
    begin(undefined, false, true)
  }
}

export const suspendPage = (persisted: boolean) => {
  const current = pair
  if (
    !persisted &&
    current?.recovery &&
    current.checkpoint &&
    saveReload({
      role: current.role,
      recovery: current.recovery,
      history: history.snapshot(),
      files: current.checkpoint.snapshot(),
    })
  ) {
    // A refresh replaces the WebRTC connection. Sending leave would revoke the other end.
    pair = undefined
    current.checkpoint.close(false)
    current.stop.abort()
  } else disconnect()
  files.reset()
  history.reset()
}

export const launch = () => {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  const saved = takeReload(navigation?.type === 'reload')
  if (!saved || !window.isSecureContext || !crypto.subtle || !window.RTCPeerConnection)
    return begin()
  const checkpoint = fileCheckpoint(files, showCacheStatus, saved.files)
  const current: Pair = {
    role: saved.role,
    recovery: saved.recovery,
    stop: new AbortController(),
    checkpoint,
  }
  pair = current
  history.restore(saved.history)
  set({ phase: 'recovering', status: 'Restoring this tab and reconnecting…' }, true)
  void checkpoint
    .restore(current.stop.signal)
    .then((missingFiles) => {
      if (pair !== current) return
      set({ missingFiles })
      return run(current)
    })
    .catch(() => {
      if (pair === current) disconnect('Could not restore this tab. Pair again.', 'error')
    })
}
