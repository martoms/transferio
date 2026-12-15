import { expect, test } from 'vitest'
import { createHistory } from '../../src/text/history'

test('a peer reusing an outgoing ID cannot couple removal of the two messages', () => {
  const log = createHistory()
  log.draft('outgoing')
  log.send(() => true)
  const sent = log.useHistory.getState().items[0]
  log.receive({ v: 1, type: 'text', id: sent.id, text: 'incoming' }, () => true)
  expect(log.useHistory.getState().items).toHaveLength(2)
  log.remove(sent.id, 'received')
  expect(log.useHistory.getState().items).toEqual([sent])
  log.receive({ v: 1, type: 'receipt', id: sent.id }, () => true)
  expect(log.useHistory.getState().items[0].state).toBe('delivered')
})
