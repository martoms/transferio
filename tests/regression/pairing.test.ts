import { expect, test, vi } from 'vitest'
import { mailbox } from '../../src/pairing/signal'
import { fresh, ephemeral } from '../../src/pairing/crypto'
import { handshake } from '../../src/pairing/handshake'

test('one lost proof leaves both tabs able to reauthenticate, with content still gated', async () => {
  const toHost: string[] = [],
    toGuest: string[] = []
  const hostKey = vi.fn(),
    guestKey = vi.fn()
  const events = {
    verify: vi.fn(),
    waiting: vi.fn(),
    connected: vi.fn(),
    ended: vi.fn(),
    receive: vi.fn(),
  }
  const host = handshake('host', 'pair', (raw) => toGuest.push(raw), {
    ...events,
    provisional: hostKey,
  })
  const guest = handshake('guest', 'pair', (raw) => toHost.push(raw), {
    ...events,
    provisional: guestKey,
  })
  await host.start()
  await guest.start()
  for (let i = 0; i < 2; i++) {
    await host.receive(toHost.shift())
    await guest.receive(toGuest.shift())
  }
  await host.approve()
  await guest.approve()
  await host.receive(toHost.shift())
  await guest.receive(toGuest.shift())
  await host.receive(toHost.shift())
  expect(guest.write({ v: 1, type: 'text' })).toBe(false)
  expect(events.connected.mock.calls.length).toBe(1)
  expect(hostKey.mock.calls.length).toBe(1)
  expect(guestKey.mock.calls.length).toBe(1)
  expect(hostKey.mock.calls[0][0] === guestKey.mock.calls[0][0]).toBe(true)
})

test('a link guest cannot be downgraded to code mode by signaling', async () => {
  const stop = new AbortController()
  const guest = await mailbox(stop.signal, { code: '00000000', key: fresh() })
  const peer = (await ephemeral()).publicKey
  await expect(guest.keys({ expires: 1000, extensions: 0, peer, via: 'code' })).rejects.toThrow()
})

test('an undelivered second approval cannot create a settled session', async () => {
  const toHost: string[] = [],
    toGuest: string[] = []
  const events = {
    verify: vi.fn(),
    waiting: vi.fn(),
    connected: vi.fn(),
    ended: vi.fn(),
    receive: vi.fn(),
  }
  const host = handshake('host', 'pair', (raw) => toGuest.push(raw), events)
  const guest = handshake('guest', 'pair', (raw) => toHost.push(raw), events)
  await host.start()
  await guest.start()
  for (let i = 0; i < 2; i++) {
    await host.receive(toHost.shift())
    await guest.receive(toGuest.shift())
  }
  await host.approve()
  await guest.receive(toGuest.shift())
  await guest.approve()
  expect(events.connected.mock.calls.length).toBe(0)
  expect(guest.write({ v: 1, type: 'text' })).toBe(false)
})
