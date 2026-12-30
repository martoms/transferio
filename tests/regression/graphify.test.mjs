import { existsSync, mkdirSync, rmSync, symlinkSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { fingerprint, updateGraph } from '../../tools/graphify.mjs'
import { gitFixture } from '../fixture.mjs'

const setup = () => {
  const { root, write, git } = gitFixture()
  const source = write('first file.ts', 'export const value = 1')
  const build = vi.fn(() => write('graphify-out/graph.json', '{}'))
  return { root, write, git, source, build }
}

test('uncommitted source, commit and Stop share one refresh until source changes', () => {
  const { root, write, git, source, build } = setup()
  expect(updateGraph(root, build)).toBe('updated')
  git('add', '--', 'first file.ts')
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'fixture'
  )
  expect(updateGraph(root, build)).toBe('unchanged')
  write('notes.md', 'notes')
  write('.codex/local.mjs', 'export const local = true')
  expect(updateGraph(root, build)).toBe('unchanged')
  expect(build).toHaveBeenCalledTimes(1)
  write('first file.ts', 'export const value = 2')
  expect(updateGraph(root, build)).toBe('updated')
  rmSync(source)
  expect(updateGraph(root, build)).toBe('updated')
  expect(build).toHaveBeenCalledTimes(3)
})

test('a failed update releases its lock and leaves changed source eligible for retry', () => {
  const { root, write, build } = setup()
  expect(updateGraph(root, build)).toBe('updated')
  write('first file.ts', 'export const value = 2')
  const fail = () => {
    throw new Error('unavailable')
  }
  expect(() => updateGraph(root, fail)).toThrow(/unavailable/)
  expect(updateGraph(root, build)).toBe('updated')
  expect(updateGraph(root, build)).toBe('unchanged')
  expect(build).toHaveBeenCalledTimes(2)
})

test('missing output forces a refresh even if the source fingerprint still matches', () => {
  const { root, build } = setup()
  expect(updateGraph(root, build)).toBe('updated')
  rmSync(join(root, 'graphify-out/graph.json'))
  expect(updateGraph(root, build)).toBe('updated')
  expect(build).toHaveBeenCalledTimes(2)
})

test('a stale lock is reported with its cause and left for the owner to inspect', () => {
  const { root, build } = setup()
  const lock = join(root, '.git/transferio/graph.lock')
  mkdirSync(lock, { recursive: true })
  const earlier = new Date(Date.now() - 300_000)
  utimesSync(lock, earlier, earlier)
  expect(() => updateGraph(root, build)).toThrow(
    expect.objectContaining({
      message: expect.stringContaining('Stale lock'),
      cause: expect.objectContaining({ code: 'EEXIST' }),
    })
  )
  expect(existsSync(lock)).toBe(true)
  expect(build).not.toHaveBeenCalled()
})

test('fingerprints regular source files but not symlink targets', ({ skip }) => {
  const { root, source, write } = setup()
  const link = join(root, 'linked-source.ts')
  try {
    symlinkSync(source, link, 'file')
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') return skip()
    throw error
  }
  const before = fingerprint(root)
  rmSync(link)
  expect(fingerprint(root)).toBe(before)
  write('linked-source.ts', 'export const another = 1')
  expect(fingerprint(root)).not.toBe(before)
})
