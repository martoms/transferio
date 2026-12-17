import { createInbox } from './inbox'
import { createOutbox } from './outbox'
import { parse, type Notify, type Packet } from './protocol'

export const createFiles = (notify: Notify, download?: (blob: Blob, name: string) => void) => {
  let write: ((packet: Packet) => void) | undefined
  const emit = (packet: Packet) => write?.(packet)
  const inbox = createInbox(emit, notify, download)
  const outbox = createOutbox(emit, notify)
  const incoming = () => inbox.useInbox.getState().incoming
  const hasItems = () => {
    const { queue, sent, staged } = outbox.useOutbox.getState()
    return Boolean(
      queue.length ||
      sent.length ||
      staged.length ||
      incoming() ||
      inbox.useInbox.getState().received.length
    )
  }

  const suspend = () => {
    write = undefined
    outbox.suspend()
  }
  const connect = (send: (packet: Packet) => void) => {
    suspend()
    write = send
    emit({ v: 2, type: 'files-ready', active: outbox.active()?.id ?? null })
  }
  const receive = (input: unknown) => {
    if (!write) return
    const packet = parse(input)
    if (!packet) return
    const { supported } = outbox.useOutbox.getState()
    if (packet.type === 'files-ready') {
      if (supported) return
      if (incoming() && incoming()?.id !== packet.active) inbox.stop()
      outbox.useOutbox.setState({ supported: true })
      outbox.offer()
      return
    }
    if (!supported) return
    const { id } = packet
    switch (packet.type) {
      case 'file-offer':
        return inbox.offer(packet)
      case 'file-chunk':
        return inbox.chunk(id, packet.offset, packet.data)
      case 'file-stop':
        if (incoming()?.id === id) {
          inbox.stop()
          notify('The other device stopped sending this file.')
        }
        return
    }
    if (id !== outbox.active()?.id) return
    switch (packet.type) {
      case 'file-skip':
        return outbox.skip()
      case 'file-full':
        return outbox.full(packet.needed)
      case 'file-next':
        return outbox.next(packet.offset)
      case 'file-done':
        return outbox.done()
    }
  }
  const end = () => {
    suspend()
    inbox.end()
    outbox.end()
  }
  const reset = () => {
    end()
    inbox.clear()
    outbox.useOutbox.setState({ sent: [] })
  }
  return { inbox, outbox, hasItems, connect, receive, suspend, end, reset }
}
