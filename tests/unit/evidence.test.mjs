import { expect, test } from 'vitest'
import { validateEvidence } from '../../tools/evidence.mjs'

const row = {
  id: 'PAIR-001',
  capability: 'pairing',
  scenario: 'Join from a phone',
  check: 'Open the invitation on a phone.',
}
const spec = '#### Scenario: Join from a phone'
const specs = { pairing: spec }

test('scenario identity includes the capability and preserves Unicode across line endings', () => {
  const name = '连接 — phone'
  const markdown = '## Added\r\n#### Scenario: ' + name + '  \r\n- **WHEN** paired\r\n'
  expect(
    validateEvidence({ first: markdown, second: markdown.replaceAll('\r', '') }, [
      { ...row, capability: 'first', scenario: name },
      { ...row, id: 'PAIR-002', capability: 'second', scenario: name },
    ])
  ).toBe(2)
})

test.each([
  ['missing coverage', [], /Missing checks/],
  ['invalid ID', [{ ...row, id: 'pair1' }], /Invalid or duplicate ID/],
  ['repeated ID', [row, row], /Invalid or duplicate ID/],
  ['repeated mapping', [row, { ...row, id: 'PAIR-002' }], /Unknown or duplicate mapping/],
  ['stale scenario', [{ ...row, scenario: 'Old title' }], /Unknown or duplicate mapping/],
  ['blank method', [{ ...row, check: '  ' }], /Missing verification method/],
  ['non-text method', [{ ...row, check: 1 }], /Missing verification method/],
])('rejects %s', (_, matrix, reason) => {
  expect(() => validateEvidence(specs, matrix)).toThrow(reason)
})

test('duplicate headings within one capability fail even with a single matrix row', () => {
  expect(() => validateEvidence({ pairing: spec + '\n' + spec }, [row])).toThrow(
    /Duplicate scenario/
  )
})

test('ignores example headings even when an inner fence is shorter', () => {
  const markdown = ['````md', '```', '#### Scenario: Example', '```', '````', spec].join('\n')
  expect(validateEvidence({ pairing: markdown }, [row])).toBe(1)
})
