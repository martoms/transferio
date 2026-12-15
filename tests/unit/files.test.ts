import { expect, test, vi } from 'vitest'
import { capacity, maxFile, slots, type Packet } from '../../src/files/protocol'
import { createFiles } from '../../src/files/transfer'

const fixture = () => {
  const files = createFiles(vi.fn())
  const packets: Packet[] = []
  files.connect((packet) => packets.push(packet))
  files.receive({ v: 1, type: 'files-ready', active: null })
  const offer = { v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'sample', size: 2 }
  return { files, offer, packets, state: files.inbox.useInbox.getState }
}

test('FILE-002 | no outgoing files or unsolicited reception without matching support', () => {
  const files = createFiles(vi.fn())
  const emit = vi.fn()
  files.connect(emit)
  files.outbox.stage([new File([], 'empty')])
  files.outbox.send()
  files.receive({ v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'ignored', size: 0 })
  expect(files.hasItems()).toBe(false)
  expect(emit).toHaveBeenCalledTimes(1)
  expect(emit.mock.calls[0][0].type).toBe('files-ready')
})

test('FILE-004 | accept exactly 50 MiB and skip oversized offers in both directions', () => {
  const { files, offer, state } = fixture()
  const sample = (size: number) =>
    Object.defineProperty(new File([], 'sample'), 'size', { value: size })
  files.outbox.stage([sample(maxFile + 1), sample(maxFile), sample(1)])
  expect(files.outbox.useOutbox.getState().staged.map((file) => file.size)).toEqual([
    50 * 1024 ** 2,
    1,
  ])
  expect(files.outbox.useOutbox.getState().warning).toContain('Skipped 1')
  files.receive({ ...offer, size: maxFile + 1 })
  expect(state().incoming).toBeUndefined()
  files.receive({ ...offer, size: maxFile })
  expect(state().incoming?.size).toBe(maxFile)
})

test.each(['bytes', 'count'])(
  'FILE-005 | pause for %s before requesting bytes, then wake on removal',
  (limit) => {
    const { files, offer, packets, state } = fixture()
    const count = limit === 'bytes' ? 2 : slots
    // Model a filled tab without allocating 100 MiB in the test worker.
    const received = Array.from({ length: count }, () => ({
      id: crypto.randomUUID(),
      name: 'sample',
      size: limit === 'bytes' ? capacity / 2 : 0,
      blob: new Blob(),
    }))
    files.inbox.useInbox.setState({ received })
    files.receive(offer)
    expect(packets.at(-1)).toMatchObject({ type: 'file-full', needed: limit === 'bytes' ? 2 : 0 })
    files.receive({ v: 1, type: 'file-chunk', id: offer.id, offset: 0, data: btoa('ok') })
    expect(state().received.length).toBe(count)
    files.inbox.remove(received[0].id)
    expect(packets.at(-1)).toMatchObject({ type: 'file-next', offset: 0 })
    files.receive({ v: 1, type: 'file-chunk', id: offer.id, offset: 0, data: btoa('ok') })
    expect(state().received[0].id).toBe(offer.id)
  }
)

test('FILE-006 | only exact bytes for this offer can complete a download', () => {
  const { files, offer, state } = fixture()
  const chunk = { v: 1, type: 'file-chunk', id: offer.id, offset: 0, data: btoa('ok') }
  files.receive({ ...offer, name: '../a\\b\u202E.txt' })
  for (const invalid of [
    { ...chunk, id: crypto.randomUUID() },
    { ...chunk, offset: 1 },
    { ...chunk, data: '!!!!' },
    { ...chunk, data: btoa('x') },
    { ...chunk, data: btoa('xyz') },
    { ...chunk, v: 2 },
    { ...chunk, extra: 1 },
  ])
    files.receive(invalid)
  expect(state().incoming?.offset).toBe(0)
  expect(state().received).toHaveLength(0)
  files.receive(chunk)
  files.receive(chunk)
  expect(state().received).toHaveLength(1)
  expect(state().received[0].name).toBe('.._a_b_.txt')
  expect(state().received[0].blob.type).toBe('application/octet-stream')
})
