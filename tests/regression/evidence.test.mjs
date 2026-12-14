import { expect, test } from 'vitest'
import { fixture } from '../fixture.mjs'

const capabilities = ['accessibility', 'device-pairing', 'text-transfer']

test('an archived change is unaffected by other released capabilities', () => {
  const { runTool, write } = fixture()
  for (const name of [...capabilities, 'future-feature']) {
    write('openspec/specs/' + name + '/spec.md', '#### Scenario: Successful operation\n')
  }
  const matrix = capabilities.map((capability, index) => ({
    id: 'CASE-00' + index,
    capability,
    scenario: 'Successful operation',
    check: 'Exercise the operation',
  }))
  write('evals/verified-text.json', JSON.stringify(matrix))
  expect(runTool('check-evidence.mjs')).toContain('3 scenarios')
})

test('a Markdown example cannot stand in for an actual scenario', () => {
  const { runTool, write } = fixture()
  write(
    'openspec/changes/add-verified-text-transfer/specs/sample/spec.md',
    ['~~~md', '#### Scenario: Example only', '~~~'].join('\n')
  )
  write(
    'evals/verified-text.json',
    JSON.stringify([
      { id: 'EX-001', capability: 'sample', scenario: 'Example only', check: 'Test' },
    ])
  )
  expect(() => runTool('check-evidence.mjs')).toThrow(/No OpenSpec scenarios/)
})
