import { expect, test, vi } from 'vitest'
import { handshake } from '../../src/pairing/handshake'
import { fresh } from '../../src/pairing/crypto'

const fixture = (resume?: string, guestKey = resume, typed = false) => {
  const hostOut: string[] = []
  const guestOut: string[] = []
  const events = () => ({
    verify: vi.fn(),
    waiting: vi.fn(),
    connected: vi.fn(),
    ended: vi.fn(),
    receive: vi.fn(),
  })
  const a = events(),
    b = events()
  const host = handshake('host', 'shared', (raw) => hostOut.push(raw), a, resume, typed)
  const guest = handshake('guest', 'shared', (raw) => guestOut.push(raw), b, guestKey, typed)
  const exchange = async () => {
    await host.start()
    await guest.start()
    for (let i = 0; i < 2; i++) {
      await guest.receive(hostOut.shift())
      await host.receive(guestOut.shift())
    }
  }
  return { host, guest, exchange, hostOut, guestOut, a, b }
}

test.each(['host', 'guest'])(
  'PAIR-004, FILE-002 | reject both directions after only %s confirms',
  async (first) => {
    const { host, guest, hostOut, guestOut, a, b, exchange } = fixture()
    await exchange()
    expect(a.verify).toHaveBeenCalledTimes(1)
    expect(a.verify.mock.calls[0][0] === b.verify.mock.calls[0][0]).toBe(true)
    const approveHost = async () => {
      await host.approve()
      await guest.receive(hostOut.shift())
    }
    const approveGuest = async () => {
      await guest.approve()
      await host.receive(guestOut.shift())
    }
    await (first === 'host' ? approveHost : approveGuest)()
    const packet = { v: 1, type: 'text', id: crypto.randomUUID(), text: 'fixture' }
    for (const side of [host, guest]) {
      expect(side.write(packet)).toBe(false)
      await side.receive(JSON.stringify(packet))
      for (const early of [
        { v: 1, type: 'files-ready', active: null },
        { v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'sample', size: 0 },
      ]) {
        expect(side.write(early)).toBe(false)
        await side.receive(JSON.stringify(early))
      }
    }
    for (const events of [a, b]) {
      expect(events.receive).not.toHaveBeenCalled()
      expect(events.connected).not.toHaveBeenCalled()
    }
    await (first === 'host' ? approveGuest : approveHost)()
    expect(a.connected.mock.calls).toHaveLength(0)
    expect(b.connected.mock.calls).toHaveLength(0)
    await host.receive(guestOut.shift())
    await guest.receive(hostOut.shift())
    expect(a.connected).toHaveBeenCalledTimes(1)
    expect(a.connected.mock.calls[0][0] === b.connected.mock.calls[0][0]).toBe(true)
    expect(host.write(packet)).toBe(true)
    await guest.receive(hostOut.shift())
    expect(b.receive).toHaveBeenCalledWith(packet)
  }
)

test('PAIR-002 | one typed response even when the guest submits twice', async () => {
  const { host, guest, exchange, hostOut, guestOut, a, b } = fixture(undefined, undefined, true)
  await exchange()
  const pin = a.verify.mock.calls[0][0].replace(' ', '')
  expect(a.verify.mock.calls[0][1] === b.verify.mock.calls[0][1]).toBe(true)
  await Promise.all([guest.approve(pin), guest.approve(pin)])
  expect(guestOut).toHaveLength(1)
  await host.receive(guestOut.shift())
  await host.approve()
  await guest.receive(hostOut.shift())
  await host.receive(guestOut.shift())
  await guest.receive(hostOut.shift())
  expect(a.connected).toHaveBeenCalledTimes(1)
  expect(b.connected).toHaveBeenCalledTimes(1)
})

test.each(['plain', 'expired'])(
  'PAIR-002 | reject %s approval for a typed locator',
  async (mode) => {
    const { host, guest, exchange, hostOut, guestOut, a, b } = fixture(undefined, undefined, true)
    await exchange()
    expect(b.verify).toHaveBeenCalledWith('', expect.any(String))
    await host.approve()
    expect(hostOut).toHaveLength(0)
    await guest.approve(a.verify.mock.calls[0][0].replace(' ', ''))
    const approval = JSON.parse(guestOut.shift()!)
    if (mode === 'plain') approval.value = fresh()
    else vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 121000)
    try {
      await expect(host.receive(JSON.stringify(approval))).rejects.toThrow(
        'Invalid verification digits'
      )
      await host.receive(JSON.stringify(approval))
      expect(host.write({})).toBe(false)
      expect(a.connected).not.toHaveBeenCalled()
    } finally {
      vi.restoreAllMocks()
    }
  }
)

test('NET-003, NET-004 | fresh proof only, no replacement tab or replay', async () => {
  const key = fresh()
  const initial = fixture(key)
  await initial.exchange()
  const old = initial.guestOut.shift()
  await initial.host.receive(old)
  await initial.guest.receive(initial.hostOut.shift())
  expect(initial.a.connected).toHaveBeenCalledTimes(1)
  expect(initial.b.connected).toHaveBeenCalledTimes(1)
  expect(initial.a.verify).not.toHaveBeenCalled()
  const replay = fixture(key)
  await replay.exchange()
  await expect(replay.host.receive(old)).rejects.toThrow()
  expect(replay.a.connected).not.toHaveBeenCalled()
  const stranger = fixture(key, fresh())
  await stranger.exchange()
  await expect(stranger.host.receive(stranger.guestOut.shift())).rejects.toThrow()
  expect(stranger.a.connected).not.toHaveBeenCalled()
})
