import { expect, test, vi } from 'vitest'
import { createHistory } from '../../src/text/history'

test.each(['remove', 'clear'])(
  'TEXT-008 | retry after %s and lost acknowledgement does not resurrect text',
  (action) => {
    const sender = createHistory()
    const receiver = createHistory()
    const outgoing = vi.fn<(data: unknown) => boolean>(() => true)
    const incoming = vi.fn<(data: unknown) => boolean>(() => true)
    sender.draft('fixture')
    sender.send(outgoing)
    const id = sender.useHistory.getState().items[0].id
    receiver.receive(outgoing.mock.calls[0][0], incoming)
    expect(incoming).toHaveBeenCalledTimes(1)
    expect(receiver.useHistory.getState().items).toHaveLength(1)
    if (action === 'remove') receiver.remove(id, 'received')
    else receiver.clear()
    expect(sender.useHistory.getState().items[0].state).toBe('pending')
    expect(sender.retry(id, outgoing)).toBe(true)
    expect(outgoing.mock.calls[0]).toEqual(outgoing.mock.calls[1])
    receiver.receive(outgoing.mock.calls[1][0], incoming)
    expect(incoming).toHaveBeenCalledTimes(2)
    expect(receiver.useHistory.getState().items).toHaveLength(0)
    sender.receive(incoming.mock.calls[1][0], outgoing)
    expect(sender.useHistory.getState().items[0].state).toBe('delivered')
    receiver.forget()
    receiver.receive(outgoing.mock.calls[1][0], incoming)
    expect(receiver.useHistory.getState().items).toHaveLength(1)
    receiver.reset()
    expect(receiver.useHistory.getState()).toEqual({ items: [], draft: '' })
  }
)
