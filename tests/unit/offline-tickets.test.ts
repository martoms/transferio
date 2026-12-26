import { describe, expect, it } from 'vitest'
import { localDescription, pack, ttl, unpack, validate } from '../../src/offline/codes'
const now = 1790000000000
const id = '1'.repeat(32)
const sdp = [
  'v=0',
  'o=- 1 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 0.0.0.0',
  'a=ice-ufrag:fixture',
  'a=ice-pwd:synthetic-only',
  'a=fingerprint:sha-256 ' + Array(32).fill('AF').join(':'),
  'a=sctp-port:5000',
  'a=candidate:1234 1 udp 123 192.168.0.123 5000 typ host',
  'a=end-of-candidates',
  '',
].join('\r\n')
const ticket = { type: 'offer' as const, id, until: now + ttl, sdp }
describe('isolated offline transport codes', () => {
  it('round-trips an exact bounded offer and distinct answer', () => {
    expect(unpack(pack(ticket), now)).toEqual(ticket)
    expect(unpack(pack({ ...ticket, type: 'answer' }), now).type).toBe('answer')
  })
  it('rejects URLs, foreign versions, expired, implausibly future, oversized and noncanonical text', () => {
    for (const bad of [
      'https://transferio.example/#join=12345678',
      'TIO2.' + pack(ticket).slice(5),
      pack({ ...ticket, until: now }),
      pack({ ...ticket, until: now + ttl * 4 }),
      'A'.repeat(24001),
      pack(ticket) + '=',
    ])
      expect(() => unpack(bad, now)).toThrow()
  })
  it('supports obscured mDNS and private IPv6; refuses public, relay, fake hostnames, extra media', () => {
    for (const ip of [
      '0cafe000-1234-1234-1234-abcdefabcdef.local',
      'fd00::b',
      'fe80::1',
      '172.31.2.4',
    ])
      expect(validate(sdp.replace('192.168.0.123', ip))).toBeTruthy()
    for (const ip of [
      '198.51.100.15',
      '192.168.1.999',
      'fe80:bad:::::',
      'example.com',
      'fd00::1.evil.test',
      '172.32.1.5',
      '127.0.0.1',
    ])
      expect(() => validate(sdp.replace('192.168.0.123', ip))).toThrow()
    for (const bad of [
      sdp.replace('typ host', 'typ relay'),
      sdp.replace('a=sctp-port:', 'm=audio 9 RTP 0\r\na=sctp-port:'),
      sdp.replace('c=IN IP4 0.0.0.0', 'c=IN IP4 1.2.3.4'),
    ])
      expect(() => validate(bad)).toThrow()
    const extra = 'a=candidate:4567 1 udp 100 198.51.100.15 5001 typ host\r\n'
    expect(localDescription(sdp + extra)).not.toContain('198.51.100.15')
  })
})
