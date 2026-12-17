import { expect, test, vi } from 'vitest'
import { createFiles } from '../../src/files/transfer'
import { batchSize, chunkSize, type Packet } from '../../src/files/protocol'

const pair = () => {
  const sender = createFiles(vi.fn())
  const receiver = createFiles(vi.fn())
  receiver.inbox.useInbox.setState({ autoAccept: false })
  const toSender: Packet[] = []
  const toReceiver: Packet[] = []
  const connect = () => {
    sender.connect((packet) => toReceiver.push(packet))
    receiver.connect((packet) => toSender.push(packet))
    sender.receive(toSender.shift())
    receiver.receive(toReceiver.shift())
  }
  const restart = () => {
    sender.suspend()
    receiver.suspend()
    toSender.length = toReceiver.length = 0
    connect()
  }
  const advance = async () => {
    await receiver.receive(toReceiver.shift())
    const incoming = receiver.inbox.useInbox.getState().incoming
    if (incoming?.phase === 'offered') await receiver.inbox.accept(incoming.id)
    await sender.receive(toSender.shift())
  }
  connect()
  return { sender, receiver, toReceiver, toSender, restart, advance }
}

test('FILE-003, FILE-007, FILE-008 | receiver controls resume and remembers a discarded delivery', async () => {
  const { sender, receiver, toReceiver, toSender, restart, advance } = pair()
  const bytes = new Uint8Array(chunkSize + 9).map((_, i) => i % 256)
  const { outbox } = sender
  const inbox = receiver.inbox.useInbox.getState
  outbox.send([new File([bytes], 'sample')])
  expect(toReceiver).toHaveLength(1)
  expect(toReceiver[0].type).toBe('file-offer')
  await advance()
  receiver.receive(toReceiver.shift())
  expect(inbox().incoming?.offset).toBe(chunkSize)
  expect(inbox().received).toHaveLength(0)
  restart()
  await advance()
  expect(toReceiver[0]).toMatchObject({ type: 'file-chunk', offset: chunkSize })
  receiver.receive(toReceiver.shift())
  expect(toSender[0].type).toBe('file-done')
  const file = inbox().received[0]
  if (!file.blob) throw new Error('Expected buffered file')
  expect(new Uint8Array(await file.blob.arrayBuffer()).every((b, i) => b === bytes[i])).toBe(true)
  expect(file.blob.size).toBe(bytes.length)
  expect(outbox.useOutbox.getState().sent).toHaveLength(0)
  receiver.inbox.remove(file.id)
  restart()
  await advance()
  expect(inbox().received).toHaveLength(0)
  expect(toReceiver).toHaveLength(0)
  expect(outbox.useOutbox.getState().sent[0].delivered).toBe(true)
  sender.reset()
  receiver.reset()
})

test('FILE-009 | a read that resolves after reset cannot reach the replacement peer', async () => {
  const { sender, receiver, toReceiver, toSender, restart } = pair()
  const file = new File(['x'], 'sample')
  let resolve!: (bytes: ArrayBuffer) => void
  const pending = new Promise<ArrayBuffer>((done) => {
    resolve = done
  })
  vi.spyOn(file, 'slice').mockReturnValue(Object.assign(new Blob(), { arrayBuffer: () => pending }))
  sender.outbox.send([file])
  receiver.receive(toReceiver.shift())
  await receiver.inbox.accept(sender.outbox.active().id)
  const reading = sender.receive(toSender.shift())
  sender.reset()
  restart()
  resolve(new ArrayBuffer(1))
  await reading
  expect(toReceiver).toHaveLength(0)
  expect(receiver.hasItems()).toBe(false)
  expect(sender.hasItems()).toBe(false)
})

test('FILE-003 | skip an unreadable source and deliver the next queued file', async () => {
  const { sender, receiver, advance } = pair()
  const file = new File(['x'], 'fixture')
  vi.spyOn(file, 'slice').mockImplementation(() => {
    throw new Error('Unavailable')
  })
  sender.outbox.send([file, new File([], 'empty')])
  await advance()
  await advance()
  await advance()
  expect(receiver.inbox.useInbox.getState().received[0].blob?.size).toBe(0)
  expect(sender.outbox.useOutbox.getState().sent.map((f) => f.delivered)).toEqual([true, false])
  receiver.end()
  expect(receiver.inbox.useInbox.getState().received).toHaveLength(1)
  receiver.reset()
  expect(receiver.hasItems()).toBe(false)
})

test('FILE-011 | decline releases queue, write once across reconnect, wait for disk close', async () => {
  const { sender, receiver, toReceiver, toSender, restart } = pair()
  sender.outbox.send([new File([], 'skip'), new File(['ok'], 'sample')])
  receiver.receive(toReceiver.shift())
  receiver.inbox.decline(sender.outbox.active().id)
  sender.receive(toSender.shift())
  receiver.receive(toReceiver.shift())
  const id = sender.outbox.active().id
  let finish!: () => void
  const closing = new Promise<void>((resolve) => {
    finish = resolve
  })
  const stream = {
    write: vi.fn().mockResolvedValue(undefined),
    close: () => closing,
    abort: vi.fn(),
  }
  await receiver.inbox.accept(id, async () => ({ name: 'chosen', stream }))
  await sender.receive(toSender.shift())
  const last = receiver.receive(toReceiver.shift())
  await Promise.resolve()
  restart()
  receiver.receive(toReceiver.shift())
  expect(toSender).toHaveLength(0)
  expect(stream.write).toHaveBeenCalledExactlyOnceWith(new TextEncoder().encode('ok'))
  finish()
  await last
  sender.receive(toSender.shift())
  expect(sender.outbox.useOutbox.getState().sent.map((i) => i.delivered)).toEqual([true, false])
  expect(receiver.inbox.useInbox.getState().received).toEqual([
    { id, name: 'chosen', size: 2, saved: true },
  ])
  receiver.reset()
  sender.reset()
})

test('FILE-007, FILE-011 | resume a partial disk batch and commit exactly the offered bytes', async () => {
  const { sender, receiver, toReceiver, toSender, restart } = pair()
  const bytes = new Uint8Array(batchSize + 9).map((_, i) => i % 251)
  sender.outbox.send([new File([bytes], 'sample')])
  receiver.receive(toReceiver.shift())
  const writes: BlobPart[] = []
  const read = vi.fn()
  const stream = {
    write: vi.fn(async (data: BlobPart) => {
      writes.push(data)
    }) as unknown as FileSystemWritableFileStream['write'],
    close: async () => {},
    abort: async () => {},
  }
  await receiver.inbox.accept(sender.outbox.active().id, async () => ({
    name: 'saved.bin',
    read,
    stream,
  }))
  await sender.receive(toSender.shift())
  expect(toReceiver.length).toBe(8)
  await receiver.receive(toReceiver.shift())
  expect(writes).toHaveLength(0)
  restart()
  await receiver.receive(toReceiver.shift())
  expect(toSender[0]).toMatchObject({ type: 'file-next', offset: chunkSize })
  await sender.receive(toSender.shift())
  while (toReceiver.length) await receiver.receive(toReceiver.shift())
  expect(toSender).toHaveLength(1)
  expect(toSender[0]).toMatchObject({ type: 'file-next', offset: batchSize })
  await sender.receive(toSender.shift())
  await receiver.receive(toReceiver.shift())
  sender.receive(toSender.shift())
  const output = await new Blob(writes).arrayBuffer()
  expect(output.byteLength).toBe(bytes.length)
  expect(new Uint8Array(output).every((value, i) => value === bytes[i])).toBe(true)
  expect(read).not.toHaveBeenCalled()
  expect(sender.outbox.useOutbox.getState().sent[0].delivered).toBe(true)
  sender.reset()
  receiver.reset()
})

test('FILE-001, FILE-012 | picking again appends behind the active offer and downloads in order', async () => {
  const { sender, receiver, toReceiver, toSender } = pair()
  receiver.inbox.useInbox.setState({ autoAccept: true })
  sender.outbox.send([new File(['first'], 'one')])
  sender.outbox.send([new File(['next'], 'two')])
  expect(toReceiver).toHaveLength(1)
  for (let i = 0; i < 4; i++) {
    await receiver.receive(toReceiver.shift())
    await sender.receive(toSender.shift())
  }
  expect(
    await Promise.all(receiver.inbox.useInbox.getState().received.map((item) => item.blob?.text()))
  ).toEqual(['next', 'first'])
  expect(sender.outbox.useOutbox.getState().sent.every((item) => item.delivered)).toBe(true)
  sender.reset()
  receiver.reset()
})
