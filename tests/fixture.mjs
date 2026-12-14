import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { onTestFinished } from 'vitest'

export const fixture = () => {
  const sandbox = mkdtempSync(join(tmpdir(), 'transferio test-'))
  onTestFinished(() => rmSync(sandbox, { recursive: true, force: true }))
  const root = join(sandbox, 'workspace')
  mkdirSync(root)
  const write = (name, content) => {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
    return file
  }
  const runTool = (name, cwd = root) => {
    const script = fileURLToPath(new URL('../tools/' + name, import.meta.url))
    return execFileSync(process.execPath, [script], {
      cwd,
      windowsHide: true,
      encoding: 'utf8',
      stdio: 'pipe',
    })
  }
  return { root, write, runTool }
}

export const gitFixture = () => {
  const files = fixture()
  const git = (...args) => execFileSync('git', args, { cwd: files.root, windowsHide: true })
  git('init', '--quiet')
  git('config', 'core.hooksPath', '.git/hooks')
  return { ...files, git }
}
