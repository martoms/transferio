import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

const change = 'openspec/changes/add-verified-text-transfer/specs'
const root = resolve(existsSync(change) ? change : 'openspec/specs')
const matrix = JSON.parse(readFileSync('evals/verified-text.json', 'utf8'))
const ids = new Set()
const scenarios = new Set()
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const spec = readFileSync(resolve(root, entry.name, 'spec.md'), 'utf8')
  for (const [, name] of spec.matchAll(/^#### Scenario: (.+)$/gm)) {
    const key = entry.name + '/' + name.trim()
    assert(!scenarios.has(key), 'Duplicate scenario: ' + key)
    scenarios.add(key)
  }
}

assert(scenarios.size, 'No OpenSpec scenarios found')
for (const { id, capability, scenario, check } of matrix) {
  assert(/^[A-Z0-9]+-\d{3}$/.test(id) && !ids.has(id), 'Invalid or duplicate ID: ' + id)
  ids.add(id)
  assert(check?.trim(), 'Missing verification method: ' + id)
  assert(scenarios.delete(capability + '/' + scenario), 'Unknown or duplicate mapping: ' + id)
}
assert.equal(scenarios.size, 0, 'Missing checks for ' + [...scenarios].join(', '))
console.log(ids.size + ' scenarios have verification methods. This does not run the product tests.')
