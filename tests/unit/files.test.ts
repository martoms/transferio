import { expect, test, vi } from 'vitest'
import { capacity, bufferThreshold, slots, type Packet } from '../../src/files/protocol'
import { createFiles } from '../../src/files/transfer'

const fixture = () => {
  const files = createFiles(vi.fn())
  files.inbox.useInbox.setState({ autoAccept: false })
  const packets: Packet[] = []
  files.connect((packet) => packets.push(packet))
  files.receive({ v: 2, type: 'files-ready', active: null })
  const offer = { v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'sample', size: 2 }
  return { files, offer, packets, state: files.inbox.useInbox.getState }
}

test('FILE-002 | no outgoing files or unsolicited reception without matching support', () => {
  const files = createFiles(vi.fn())
  const emit = vi.fn()
  files.connect(emit)
  files.outbox.send([new File([], 'empty')])
  files.receive({ v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'ignored', size: 0 })
  expect(files.hasItems()).toBe(false)
  expect(emit).toHaveBeenCalledTimes(1)
  expect(emit.mock.calls[0][0].type).toBe('files-ready')
})

test('FILE-004 | allow large files and reject unsafe offsets', () => {
  const { files, offer, state } = fixture()
  const sample = (size: number) =>
    Object.defineProperty(new File([], 'sample'), 'size', { value: size })
  files.outbox.send([
    sample(Number.MAX_SAFE_INTEGER + 1),
    sample(2 ** 33),
    sample(bufferThreshold + 1),
    sample(bufferThreshold),
    sample(1),
  ])
  expect(files.outbox.useOutbox.getState().queue.map((file) => file.size)).toEqual([
    2 ** 33,
    bufferThreshold + 1,
    50 * 1024 ** 2,
    1,
  ])
  expect(files.outbox.useOutbox.getState().warning).toContain('Skipped 1')
  files.receive({ ...offer, size: Number.MAX_SAFE_INTEGER + 1 })
  expect(state().incoming).toBeUndefined()
  files.receive({ ...offer, size: 2 ** 33 })
  expect(state().incoming?.size).toBe(2 ** 33)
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
    void files.inbox.accept(offer.id)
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
  void files.inbox.accept(offer.id)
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
  expect(state().received[0].blob?.type).toBe('application/octet-stream')
})

test('FILE-011 | wait for acceptance, ignore early bytes and allow canceling the picker', async () => {
  const { files, offer, packets, state } = fixture()
  files.receive(offer)
  files.receive(offer)
  await files.receive({ v: 1, type: 'file-chunk', id: offer.id, offset: 0, data: btoa('ok') })
  await files.inbox.accept(offer.id, async () => {
    throw new DOMException('Canceled', 'AbortError')
  })
  expect(packets.map((p) => p.type)).toEqual(['files-ready'])
  expect(state().incoming?.phase).toBe('offered')
  expect(state().received).toHaveLength(0)
  files.inbox.decline(offer.id)
  expect(packets.at(-1)?.type).toBe('file-skip')
})

test('FILE-002 | legacy tabs cannot start an automatic transfer', () => {
  const files = createFiles(vi.fn())
  const send = vi.fn()
  files.connect(send)
  expect(send).toHaveBeenCalledWith({ v: 2, type: 'files-ready', active: null })
  files.receive({ v: 1, type: 'files-ready', active: null })
  files.outbox.send([new File([], 'sample')])
  files.receive({ v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'sample', size: 0 })
  expect(files.hasItems()).toBe(false)
})

test.each(['write', 'close'] as const)(
  'FILE-011 | a failed %s never reports delivery',
  async (step) => {
    const { files, offer, packets, state } = fixture()
    const stream = {
      write: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
      abort: vi.fn().mockResolvedValue(undefined),
    }
    stream[step].mockRejectedValueOnce(new Error('full'))
    files.receive(offer)
    await files.inbox.accept(offer.id, async () => ({ name: 'sample', stream }))
    await files.receive({ v: 1, type: 'file-chunk', id: offer.id, offset: 0, data: btoa('ok') })
    expect(stream.abort).toHaveBeenCalled()
    expect(packets.map((p) => p.type)).toEqual(['files-ready', 'file-next', 'file-skip'])
    expect(state().received).toHaveLength(0)
  }
)

test('FILE-012, FILE-013 | only a new completed automatic receipt downloads and opens History', async () => {
  const show = vi.fn()
  const download = vi.fn()
  const files = createFiles(vi.fn(), download, show)
  const offer = { v: 1, type: 'file-offer', id: crypto.randomUUID(), name: 'test', size: 2 }
  files.connect(vi.fn())
  files.receive({ v: 2, type: 'files-ready', active: null })
  await files.receive(offer)
  expect(show).not.toHaveBeenCalled()
  await files.receive({ v: 1, type: 'file-chunk', id: offer.id, offset: 0, data: btoa('ok') })
  await files.receive(offer)
  expect(download).toHaveBeenCalledOnce()
  expect(show).toHaveBeenCalledOnce()
  files.inbox.useInbox.setState({ autoAccept: false })
  await files.receive({ ...offer, id: crypto.randomUUID(), size: 0 })
  expect(files.inbox.useInbox.getState().incoming?.phase).toBe('offered')
  expect(show).toHaveBeenCalledOnce()
})
