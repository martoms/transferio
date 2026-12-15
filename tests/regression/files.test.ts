import { expect, test, vi } from 'vitest'
import { createFiles } from '../../src/files/transfer'

test('FILE-009 | a stopped offer clears the waiting state and announces the interruption', () => {
  const notify = vi.fn()
  const files = createFiles(notify)
  const id = crypto.randomUUID()
  files.connect(vi.fn())
  files.receive({ v: 1, type: 'files-ready', active: null })
  files.receive({ v: 1, type: 'file-offer', id, name: 'sample', size: 1 })
  expect(files.inbox.useInbox.getState().incoming?.id).toBe(id)
  files.receive({ v: 1, type: 'file-stop', id })
  expect(files.hasItems()).toBe(false)
  expect(notify).toHaveBeenLastCalledWith('The other device stopped sending this file.')
})
