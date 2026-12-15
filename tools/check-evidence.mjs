import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { validateEvidence } from './evidence.mjs'

const files = process.argv[2] === 'files'
const change = files
  ? 'openspec/changes/add-resumable-files/specs'
  : 'openspec/changes/add-verified-text-transfer/specs'
const active = existsSync(change)
const root = resolve(active ? change : 'openspec/specs')
// Released specs also include capabilities outside this change's matrix.
const capabilities = active
  ? readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  : files
    ? ['file-transfer']
    : ['accessibility', 'device-pairing', 'text-transfer']
const specs = Object.fromEntries(
  capabilities.map((name) => [name, readFileSync(resolve(root, name, 'spec.md'), 'utf8')])
)
const matrix = JSON.parse(
  readFileSync(files ? 'evals/files.json' : 'evals/verified-text.json', 'utf8')
)
const count = validateEvidence(specs, matrix)
console.log(count + ' scenarios have verification methods. This does not run the product tests.')
