import { expect, test } from 'vitest'
import { ephemeral, fresh, fingerprint } from '../../src/pairing/crypto'

test('PAIR-002 | a setup envelope is bound to both ephemeral keys, fragment and direction', async () => {
  const a = await ephemeral()
  const b = await ephemeral()
  const secret = fresh()
  for (const input of ['', secret]) {
    const sender = await a.agree(b.publicKey, 'room', input)
    const receiver = await b.agree(a.publicKey, 'room', input)
    const box = await sender.seal('offer', 'synthetic description')
    expect(await receiver.open('offer', box)).toBe('synthetic description')
    await expect(receiver.open('answer', box)).rejects.toThrow()
    const stranger = await b.agree(a.publicKey, 'room', fresh())
    await expect(stranger.open('offer', box)).rejects.toThrow()
  }
})

test('PAIR-004 | reject missing or ambiguous DTLS fingerprints', () => {
  const one = 'a=fingerprint:sha-256 ' + 'AB:'.repeat(31) + 'CD\r\n'
  expect(fingerprint(one)).toHaveLength(95)
  expect(() => fingerprint(one + one)).toThrow()
  expect(() => fingerprint('')).toThrow()
})
