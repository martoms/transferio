import { expect, test, vi } from 'vitest'
import { createFiles } from '../../src/files/transfer'
import { chunkSize, type Packet } from '../../src/files/protocol'

const pair = () => {
  const sender = createFiles(vi.fn())
  const receiver = createFiles(vi.fn())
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
    receiver.receive(toReceiver.shift())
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
  outbox.stage([new File([bytes], 'sample')])
  expect(toReceiver).toHaveLength(0)
  outbox.send()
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
  sender.outbox.stage([file])
  sender.outbox.send()
  receiver.receive(toReceiver.shift())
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
  sender.outbox.stage([file, new File([], 'empty')])
  sender.outbox.send()
  await advance()
  await advance()
  await advance()
  expect(receiver.inbox.useInbox.getState().received[0].blob.size).toBe(0)
  expect(sender.outbox.useOutbox.getState().sent.map((f) => f.delivered)).toEqual([true, false])
  receiver.end()
  expect(receiver.inbox.useInbox.getState().received).toHaveLength(1)
  receiver.reset()
  expect(receiver.hasItems()).toBe(false)
})
