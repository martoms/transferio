import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { fixture, gitFixture } from '../fixture.mjs'

test('the CLI checks the active change and reports missing evidence with its capability', () => {
  const { write, runTool } = fixture()
  const matrix = [{ id: 'SEND-001', capability: 'text', scenario: 'Send', check: 'Send once' }]
  write('evals/verified-text.json', JSON.stringify(matrix))
  write('openspec/specs/text/spec.md', '#### Scenario: Previous behavior')
  const path = 'openspec/changes/add-verified-text-transfer/specs/text/spec.md'
  write(path, '#### Scenario: Send')
  expect(runTool('check-evidence.mjs')).toContain('1 scenario')
  write(path, '#### Scenario: Send\n#### Scenario: Retry')
  expect(() => runTool('check-evidence.mjs')).toThrow(/Missing checks for text\/Retry/)
})

test('installing from a subdirectory twice preserves existing Codex hooks and registers one pair', () => {
  const { root, write, runTool } = gitFixture()
  const existing = { hooks: [{ type: 'command', command: 'echo existing' }] }
  const settings = write('.codex/hooks.json', JSON.stringify({ hooks: { Stop: [existing] } }))
  const subdir = join(root, '.codex')
  runTool('install-hooks.mjs', subdir)
  const hook = join(root, '.git/hooks/post-commit')
  const original = readFileSync(hook, 'utf8')
  expect(existsSync(join(root, '../.git'))).toBe(false)
  expect(original).toContain('node tools/graphify.mjs')
  runTool('install-hooks.mjs')
  expect(readFileSync(hook, 'utf8')).toBe(original)
  const { Stop } = JSON.parse(readFileSync(settings, 'utf8')).hooks
  expect(Stop).toHaveLength(2)
  expect(Stop[0]).toEqual(existing)
  expect(Stop[1].hooks[0].command).toBe(
    'node "' + root.replaceAll('\\', '/') + '/tools/graphify.mjs" --codex'
  )
})

test('a custom post-commit hook remains intact and no partial Codex install is left', () => {
  const { root, write, runTool } = gitFixture()
  const original = '#!/bin/sh\necho custom\n'
  const hook = write('.git/hooks/post-commit', original)
  expect(() => runTool('install-hooks.mjs')).toThrow(/Preserved existing post-commit hook/)
  expect(readFileSync(hook, 'utf8')).toBe(original)
  expect(existsSync(join(root, '.codex/hooks.json'))).toBe(false)
})

test('the installer refuses a custom Git hooks directory before writing either hook', () => {
  const { root, git, runTool } = gitFixture()
  git('config', 'core.hooksPath', 'custom-hooks')
  expect(() => runTool('install-hooks.mjs')).toThrow(/Custom hooks directory detected/)
  expect(existsSync(join(root, 'custom-hooks'))).toBe(false)
  expect(existsSync(join(root, '.codex/hooks.json'))).toBe(false)
})
