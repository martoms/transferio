import { expect, it } from 'vitest'
import { parseScanLink } from '../../src/pairing/scan-link'
const origin = 'https://transferio.example'
const code = '01234567',
  key = 'a'.repeat(43)
const suffix = '/#join=' + code + '.' + key
it('only accepts canonical, same-origin, complete Transferio invitations', () => {
  expect(parseScanLink(origin + suffix, origin)).toEqual({ code, key })
  for (const value of [
    code,
    suffix,
    origin + suffix + '\n',
    origin + '/?q=1' + suffix.slice(1),
    'http://transferio.example' + suffix,
    'https://user@transferio.example' + suffix,
    'https://transferio.example.invalid' + suffix,
    origin + suffix + 'X',
    'javascript:alert(1)',
    'transferio-offline:v1:example',
  ])
    expect(parseScanLink(value, origin)).toBeUndefined()
})
