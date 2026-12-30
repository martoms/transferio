import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  realpathSync,
  readFileSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const git = (root, ...args) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  })

export const fingerprint = (root) => {
  const hash = createHash('sha256')
  const paths = git(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard')
  for (const name of paths.split('\0').sort()) {
    if (!/\.(?:[cm]?[jt]sx?|css|html|cs|xaml|sh|ps1|py)$/i.test(name)) continue
    if (
      /(^|\/)(?:\.env[^/]*|\.codex|\.agents|\.hallmark|node_modules|graphify-out|dist|coverage|test-results|playwright-report)(\/|$)/i.test(
        name
      )
    )
      continue
    const file = join(root, name)
    // Read from a single validated descriptor. Never inspect a pathname then reopen it.
    let fd
    try {
      fd = openSync(
        file,
        constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)
      )
    } catch (error) {
      if (['ENOENT', 'ELOOP', 'ENOTDIR', 'EISDIR'].includes(error.code)) continue
      throw error
    }
    try {
      const actual = fstatSync(fd)
      const entry = lstatSync(file, { throwIfNoEntry: false })
      if (
        !actual.isFile() ||
        !entry?.isFile() ||
        actual.dev !== entry.dev ||
        actual.ino !== entry.ino
      )
        continue
      const inside = relative(realpathSync(root), realpathSync(file))
      if (
        inside === '..' ||
        inside.startsWith('../') ||
        inside.startsWith('..\\') ||
        isAbsolute(inside)
      )
        continue
      hash
        .update(name)
        .update('\0')
        .update(createHash('sha256').update(readFileSync(fd)).digest())
    } finally {
      closeSync(fd)
    }
  }
  return hash.digest('hex')
}

const rebuild = (root) => {
  execFileSync('graphify', ['update', '.'], {
    cwd: root,
    windowsHide: true,
    timeout: 180_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (!existsSync(join(root, 'graphify-out/graph.json')))
    throw new Error('Graphify produced no graph')
}

export const updateGraph = (root, run = rebuild) => {
  const state = resolve(root, git(root, 'rev-parse', '--git-path', 'transferio').trim())
  mkdirSync(state, { recursive: true })
  const lock = join(state, 'graph.lock')
  const stamp = join(state, 'graph.sha256')
  const started = Date.now()
  for (;;) {
    try {
      mkdirSync(lock)
      break
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      const age = Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now())
      if (age > 240_000) {
        throw new Error(
          'Stale lock. Check for running Graphify processes before removing ' + lock,
          {
            cause: error,
          }
        )
      }
      if (Date.now() - started > 195_000) {
        throw new Error('Graphify is still busy. Retry the update.', { cause: error })
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250)
    }
  }
  try {
    const current = fingerprint(root)
    if (
      existsSync(join(root, 'graphify-out/graph.json')) &&
      existsSync(stamp) &&
      readFileSync(stamp, 'utf8') === current
    )
      return 'unchanged'
    run(root)
    writeFileSync(stamp, current)
    return 'updated'
  } finally {
    rmdirSync(lock)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const codex = process.argv.includes('--codex')
  try {
    const result = updateGraph(git(process.cwd(), 'rev-parse', '--show-toplevel').trim())
    console.log(codex ? '{}' : 'Graphify: ' + result)
  } catch (error) {
    const warning =
      'Graphify update failed. Run pnpm graph:update to retry. ' +
      (error.code ?? error.message.split('\n')[0])
    if (codex) console.log(JSON.stringify({ systemMessage: warning }))
    else {
      console.error(warning)
      process.exitCode = 1
    }
  }
}
