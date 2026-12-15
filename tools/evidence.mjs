import { strict as assert } from 'node:assert'

const scenarioNames = (spec) => {
  const names = []
  let fence
  for (const line of spec.split(/\r?\n/)) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (marker) {
      if (!fence) fence = marker[1]
      else if (marker[1].startsWith(fence) && !marker[2].trim()) fence = undefined
      continue
    }
    if (fence) continue
    const heading = line.match(/^#### Scenario: (.+)$/)
    if (heading) names.push(heading[1].trim())
  }
  return names
}

export const validateEvidence = (specs, matrix) => {
  const scenarios = new Set()
  for (const [capability, spec] of Object.entries(specs)) {
    for (const name of scenarioNames(spec)) {
      const key = capability + '/' + name
      assert(!scenarios.has(key), 'Duplicate scenario: ' + key)
      scenarios.add(key)
    }
  }

  assert(scenarios.size, 'No OpenSpec scenarios found')
  const ids = new Set()
  for (const { id, capability, scenario, check } of matrix) {
    assert(/^[A-Z0-9]+-\d{3}$/.test(id) && !ids.has(id), 'Invalid or duplicate ID: ' + id)
    ids.add(id)
    assert(typeof check === 'string' && check.trim(), 'Missing verification method: ' + id)
    assert(scenarios.delete(capability + '/' + scenario), 'Unknown or duplicate mapping: ' + id)
  }
  assert.equal(scenarios.size, 0, 'Missing checks for ' + [...scenarios].join(', '))
  return ids.size
}
