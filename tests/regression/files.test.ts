import { expect, test, vi } from 'vitest'
import { createFiles } from '../../src/files/transfer'
import { batchSize, chunkSize, bufferThreshold } from '../../src/files/protocol'
import { fileCheckpoint } from '../../src/files/checkpoint'
import { eligible } from '../../src/files/cache'

test('FILE-009 | prioritize received files when a full reload cache changes', () => {
  const mock = () => ({ size: bufferThreshold }) as Blob
  const queued = Array.from({ length: 4 }, mock)
  const received = [mock(), mock()]
  expect(eligible(queued).size).toBe(4)
  const retained = eligible([...received, ...queued])
  expect(retained.size).toBe(4)
  expect(retained.has(received[1])).toBe(true)
  expect(retained.has(queued[2])).toBe(false)
})

test('FILE-007 | restart at zero only after a receiver loses partial bytes on reload', async () => {
  const send = vi.fn()
  const files = createFiles(vi.fn())
  const ready = { v: 2, type: 'files-ready', active: null }
  files.connect(send)
  files.receive(ready)
  files.outbox.send([new File([new Uint8Array(2 * batchSize + chunkSize)], 'sample')])
  const id = files.outbox.active().id
  const next = (offset: number) => files.receive({ v: 1, type: 'file-next', id, offset })
  await next(0)
  await next(batchSize)
  await next(2 * batchSize)
  send.mockClear()
  await next(0)
  expect(send).not.toHaveBeenCalled()
  files.suspend()
  files.connect(send)
  files.receive(ready)
  await next(0)
  expect(send).toHaveBeenNthCalledWith(
    3,
    expect.objectContaining({ type: 'file-chunk', id, offset: 0 })
  )
  files.reset()
})

test('FILE-008 | refresh retains the receipt for a removed download', () => {
  const files = createFiles(vi.fn())
  const send = vi.fn()
  const offer = { id: crypto.randomUUID(), name: 'sample', size: 0 }
  files.inbox.offer(offer)
  void files.inbox.accept(offer.id)
  files.inbox.remove(offer.id)
  const restored = createFiles(vi.fn())
  restored.inbox.restore([], files.inbox.completedIds())
  restored.connect(send)
  restored.inbox.offer(offer)
  expect(send).toHaveBeenLastCalledWith({ v: 1, type: 'file-done', id: offer.id })
  expect(restored.hasItems()).toBe(false)
})

test('FILE-009 | a stopped offer clears the waiting state and announces the interruption', () => {
  const notify = vi.fn()
  const files = createFiles(notify)
  const id = crypto.randomUUID()
  files.connect(vi.fn())
  files.receive({ v: 2, type: 'files-ready', active: null })
  files.receive({ v: 1, type: 'file-offer', id, name: 'sample', size: 1 })
  expect(files.inbox.useInbox.getState().incoming?.id).toBe(id)
  files.receive({ v: 1, type: 'file-stop', id })
  expect(files.hasItems()).toBe(false)
  expect(notify).toHaveBeenLastCalledWith('The other device stopped sending this file.')
})

test('FILE-011 | preserve a lost decline and abort a stale destination after reset', async () => {
  const files = createFiles(vi.fn())
  const send = vi.fn()
  files.connect(send)
  const offer = { id: crypto.randomUUID(), name: 'sample', size: 0 }
  files.inbox.useInbox.setState({ autoAccept: false })
  files.inbox.offer(offer)
  files.inbox.decline(offer.id)
  const declined = files.inbox.skippedIds()
  files.inbox.restore([], [], declined, false)
  files.inbox.offer(offer)
  expect(send).toHaveBeenLastCalledWith({ v: 1, type: 'file-skip', id: offer.id })
  expect(files.hasItems()).toBe(false)
  files.reset()
  files.inbox.offer(offer)
  const stream = { write: vi.fn(), close: vi.fn(), abort: vi.fn().mockResolvedValue(undefined) }
  const pending = files.inbox.accept(offer.id, async () => ({ name: 'sample', stream }))
  files.reset()
  await pending
  expect(stream.abort).toHaveBeenCalledOnce()
  expect(stream.close).not.toHaveBeenCalled()
  expect(files.hasItems()).toBe(false)
})

test('FILE-012 | enabling automatic receipt does not approve a pending manual file across refresh', async () => {
  const files = createFiles(vi.fn())
  const first = { id: crypto.randomUUID(), name: 'sample', size: 0 }
  files.inbox.useInbox.setState({ autoAccept: false })
  files.inbox.offer(first)
  files.inbox.useInbox.setState({ autoAccept: true })
  const snapshot = fileCheckpoint(files, vi.fn()).snapshot()
  const restored = createFiles(vi.fn())
  await fileCheckpoint(restored, vi.fn(), snapshot).restore(new AbortController().signal)
  await restored.inbox.offer(first)
  expect(restored.inbox.useInbox.getState().incoming?.phase).toBe('offered')
  restored.inbox.decline(first.id)
  await restored.inbox.offer({ ...first, id: crypto.randomUUID() })
  expect(restored.inbox.useInbox.getState().received).toHaveLength(1)
})
