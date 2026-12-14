import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { updateGraph } from './graphify.mjs'

test('one refresh per distinct working tree, including untracked changes, deletes and retries', t => {
  const root = mkdtempSync(join(tmpdir(), 'transferio-graph-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd: root, windowsHide: true })
  git('init', '--quiet')
  const source = join(root, 'first file.ts')
  writeFileSync(source, 'export const value = 1')
  let calls = 0
  const run = () => {
    calls++
    mkdirSync(join(root, 'graphify-out'), { recursive: true })
    writeFileSync(join(root, 'graphify-out/graph.json'), '{}')
  }
  assert.equal(updateGraph(root, run), 'updated')
  git('add', '--', 'first file.ts')
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture')
  assert.equal(updateGraph(root, run), 'unchanged')
  writeFileSync(join(root, 'notes.md'), 'notes')
  assert.equal(updateGraph(root, run), 'unchanged')
  writeFileSync(source, 'export const value = 2')
  assert.throws(() => updateGraph(root, () => { throw new Error('unavailable') }), /unavailable/)
  assert.equal(updateGraph(root, run), 'updated')
  rmSync(source)
  assert.equal(updateGraph(root, run), 'updated')
  assert.equal(calls, 3)
})
