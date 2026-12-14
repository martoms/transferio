import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', windowsHide: true }).trim()
const root = git('rev-parse', '--show-toplevel')
const hooks = resolve(root, git('rev-parse', '--git-path', 'hooks'))
const hook = join(hooks, 'post-commit')
const config = join(root, '.codex', 'hooks.json')
const read = (file, fallback) => existsSync(file) ? readFileSync(file, 'utf8') : fallback
const existing = read(hook, '')
const marker = '# Transferio local graph update'
const command = 'node "' + join(root, 'tools', 'graphify.mjs').replaceAll('\\', '/') + '" --codex'
const settings = JSON.parse(read(config, '{}'))
settings.hooks ??= {}
settings.hooks.Stop ??= []

if (hooks !== resolve(root, git('rev-parse', '--git-common-dir'), 'hooks')) {
  throw new Error('Custom hooks directory detected. Chain node tools/graphify.mjs from your existing post-commit hook.')
}
if (existing && !existing.includes(marker)) {
  throw new Error('Preserved existing post-commit hook. Chain node tools/graphify.mjs manually.')
}
if (!existing) {
  mkdirSync(hooks, { recursive: true })
  writeFileSync(hook, ['#!/bin/sh', marker, 'node tools/graphify.mjs || echo "Graph refresh failed. Commit preserved." >&2', ''].join('\n'), { flag: 'wx' })
  chmodSync(hook, 0o755)
}
if (!settings.hooks.Stop.some(group => group.hooks?.some(h => h.command === command))) {
  settings.hooks.Stop.push({ hooks: [{ type: 'command', command, timeout: 420, statusMessage: 'Checking Transferio source changes' }] })
  mkdirSync(dirname(config), { recursive: true })
  writeFileSync(config, JSON.stringify(settings, null, 2) + '\n')
}
console.log('Git post-commit and Codex Stop hooks configured. Review the Stop hook in Codex before its first run.')
