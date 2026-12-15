import { expect, test } from 'vitest'
import { processSignal } from '../../server/rooms'
import { memoryStore } from '../../server/store'

const setup = () => {
  let time = 1000
  const now = () => time
  const store = memoryStore(now)
  const call = (action: string, letter = 'h', data: object = {}) =>
    processSignal(
      store,
      'test',
      { action, room: 'r'.repeat(43), token: letter.repeat(43), ...data },
      now
    )
  const open = () => call('open', 'h', { publicKey: 'p'.repeat(87) })
  const claim = (letter = 'g', via = 'code') =>
    call('claim', letter, { via, publicKey: 'q'.repeat(87) })
  return {
    call,
    open,
    claim,
    advance: (ms: number) => {
      time += ms
    },
  }
}

test('PAIR-003 | one atomic winner across code and link, no replay or unauthorized writes', async () => {
  const { open, call, claim } = setup()
  await open()
  const results = await Promise.all([claim(), claim('l', 'link')])
  expect(results.map((r) => r.status).sort()).toEqual([200, 409])
  expect((await claim('z')).status).toBe(409)
  expect((await call('close', 'z')).status).toBe(409)
  expect((await call('extend')).status).toBe(409)
  expect((await call('poll')).status).toBe(200)
  expect((await call('offer', 'h', { box: 'a'.repeat(50), text: 'synthetic' })).status).toBe(400)
  expect((await call('close')).status).toBe(200)
  expect((await claim()).status).toBe(409)
})

test('A11Y-002 | ten extensions of the same locator, never after expiration', async () => {
  const { open, call, advance, claim } = setup()
  expect(await open()).toMatchObject({ response: { expires: 120000 } })
  for (let count = 1; count <= 10; count++) {
    advance(120000 - (count === 1 ? 30000 : 0))
    expect(await call('extend')).toMatchObject({ response: { expires: 150000, extensions: count } })
  }
  expect((await call('extend')).status).toBe(409)
  advance(150000)
  expect((await call('extend')).status).toBe(409)
  expect((await claim()).status).toBe(409)
})

test('PAIR-006 | misses count, control remains available and throttling expires', async () => {
  const { claim, open, call, advance } = setup()
  for (let i = 0; i < 20; i++) expect((await claim()).status).toBe(409)
  await open()
  expect((await claim()).status).toBe(429)
  expect((await call('poll')).status).toBe(200)
  advance(60000)
  expect((await claim()).status).toBe(200)
})
