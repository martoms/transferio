import { encode, decode, fingerprint } from '../pairing/crypto'

export type Ticket = { type: 'offer' | 'answer'; id: string; until: number; sdp: string }
export const ttl = 5 * 60_000
export const maxCode = 24000
const invalid = (): never => {
  throw Error('Not a current Transferio offline code.')
}
const isIP = (s: string) => {
  const v = s.split('.')
  if (v.length === 4 && v.every((n) => /^(0|[1-9]\d{0,2})$/.test(n) && +n <= 255)) {
    const [a, b] = v.map(Number)
    return (
      a === 10 ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 169 && b === 254)
    )
  }
  if (!/^(?:f[cd]|fe[89ab])[a-f0-9:]{2,37}$/i.test(s)) return false
  try {
    return Boolean(new URL('http://[' + s + ']/').hostname)
  } catch {
    return false
  }
}
const localAddress = (s: string) =>
  isIP(s) || /^[a-z0-9](?:[a-z0-9-]{0,60}[a-z0-9])?\.local\.?$/i.test(s)
const localCandidate = (line: string) => {
  const e = line.split(' ')
  return (
    e.length >= 8 &&
    /^a=candidate:[a-zA-Z0-9+/_-]{1,40}$/.test(e[0]) &&
    e[1] === '1' &&
    /^(?:udp|tcp)$/i.test(e[2]) &&
    /^\d{1,10}$/.test(e[3]) &&
    localAddress(e[4]) &&
    /^\d{1,5}$/.test(e[5]) &&
    Number(e[5]) > 0 &&
    Number(e[5]) <= 65535 &&
    e[6] === 'typ' &&
    e[7] === 'host' &&
    !/\b(?:raddr|rport)\b/i.test(line)
  )
}
// Reject foreign/media descriptions before the browser is asked to contact a candidate.
// Opaque signaling text belongs only in the in-person exchange, never a URL/log/storage.
export const validate = (sdp: string) => {
  if (!sdp || sdp.length > 17000 || !/^[\x20-\x7e\r\n]+$/.test(sdp)) invalid()
  const l = sdp.trimEnd().split(/\r?\n/)
  if (l.length > 160 || l.some((s) => s.length > 650)) invalid()
  const media = l.filter((s) => s.startsWith('m='))
  const cand = l.filter((s) => s.startsWith('a=candidate:'))
  if (
    l[0] !== 'v=0' ||
    media.length !== 1 ||
    !/^m=application \d{1,5} UDP\/DTLS\/SCTP webrtc-datachannel$/.test(media[0]) ||
    cand.length === 0 ||
    cand.length > 32 ||
    !cand.every(localCandidate)
  )
    invalid()
  const address = (s: string) => s === '0.0.0.0' || s === '::' || s === '127.0.0.1' || isIP(s)
  for (const s of l) {
    if (s.startsWith('c=') && !(/^c=IN IP[46] [\da-f:.]+$/i.test(s) && address(s.split(' ')[2])))
      invalid()
    if (
      s.startsWith('o=') &&
      !(/^o=- \d+ \d+ IN IP[46] [\da-f:.]+$/i.test(s) && address(s.split(' ')[5]))
    )
      invalid()
    if (/^a=(remote-candidates|ice-lite|rtcp|rtpmap|ssrc|crypto)[:\s]*/i.test(s)) invalid()
  }
  if (
    l.filter((s) => s.startsWith('a=fingerprint:')).length !== 1 ||
    !l.some((s) => /^a=sctp-port:\d{1,5}$/.test(s)) ||
    !l.some((s) => s.startsWith('a=ice-pwd:')) ||
    !l.some((s) => s.startsWith('a=ice-ufrag:'))
  )
    invalid()
  fingerprint(sdp)
  return sdp
}
export const localDescription = (raw: string) => {
  const lines = raw
    .trimEnd()
    .split(/\r?\n/)
    .filter((s) => !s.startsWith('a=candidate:') || localCandidate(s))
  // ICE uses the explicit candidate lines, not a public default address from a multi-homed host.
  return validate(
    lines.map((s) => (s.startsWith('c=IN IP') ? 'c=IN IP4 0.0.0.0' : s)).join('\r\n') + '\r\n'
  )
}
export const pack = (t: Ticket) =>
  [
    'TIO1',
    t.type === 'offer' ? 'O' : 'A',
    t.id,
    t.until,
    encode(new TextEncoder().encode(t.sdp)),
  ].join('.')
export const unpack = (raw: string, now = Date.now()): Ticket => {
  if (!raw || raw.length > maxCode) invalid()
  const m = /^TIO1\.([OA])\.([a-f0-9]{32})\.(\d{13})\.([A-Za-z0-9_-]+)$/.exec(raw)
  if (!m) return invalid()
  const until = Number(m[3])
  if (until <= now || until > now + ttl + 15000) return invalid()
  try {
    const bytes = decode(m[4])
    if (encode(bytes) !== m[4]) return invalid()
    return {
      type: m[1] === 'O' ? 'offer' : 'answer',
      id: m[2],
      until,
      sdp: validate(new TextDecoder('utf-8', { fatal: true }).decode(bytes)),
    }
  } catch {
    return invalid()
  }
}
