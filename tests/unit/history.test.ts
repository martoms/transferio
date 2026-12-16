import { expect, test, vi } from 'vitest'
import { createHistory } from '../../src/text/history'

test('PRIV-001 | retry after refresh acknowledges a removed message without restoring its contents', () => {
  const first = createHistory()
  const write = vi.fn(() => true)
  const packet = { type: 'text', id: crypto.randomUUID(), v: 1, text: 'removed' }
  first.receive(packet, write)
  first.clear()
  first.draft('draft')
  const refreshed = createHistory()
  refreshed.restore(first.snapshot())
  refreshed.receive(packet, write)
  expect(write).toHaveBeenCalledTimes(2)
  expect(refreshed.useHistory.getState()).toEqual({ draft: 'draft', items: [] })
})

test('TEXT-001 to TEXT-003 | only explicit send, exact text and matching receipt', () => {
  const log = createHistory()
  const write = vi.fn(() => true)
  const text = '  a 🪴\n<div>literal</div>'
  log.draft(text)
  expect(write).not.toHaveBeenCalled()
  log.send(write)
  const sent = log.useHistory.getState().items[0]
  expect(sent).toMatchObject({ text, state: 'pending' })
  expect(write).toHaveBeenCalledWith({ type: 'text', id: sent.id, v: 1, text })
  for (const frame of [
    { type: 'receipt', id: crypto.randomUUID(), v: 1 },
    { type: 'receipt', id: sent.id, v: 2 },
    { type: 'text', v: 1, text, id: sent.id, extra: true },
  ]) {
    log.receive(frame, write)
  }
  expect(log.useHistory.getState().items).toEqual([sent])
  log.receive({ type: 'receipt', id: sent.id, v: 1 }, write)
  expect(log.useHistory.getState().items[0].state).toBe('delivered')
  expect(log.retry(sent.id, write)).toBe(false)
})

test('TEXT-003 | backpressure and oversize do not clear a draft or invent delivery', () => {
  const log = createHistory()
  const write = vi.fn(() => false)
  log.draft('temporary')
  log.send(write)
  expect(log.useHistory.getState()).toEqual({ draft: 'temporary', items: [] })
  log.draft('🙂'.repeat(20000))
  expect(log.send(write)).toContain('too long')
  expect(write).toHaveBeenCalledTimes(1)
})
