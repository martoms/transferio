const encoder = new TextEncoder()
export const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
export const decode = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
export const fresh = () => encode(crypto.getRandomValues(new Uint8Array(32)))
const hash = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))
export const digest = async (text: string) => encode(await hash(text))

export const newCode = () => {
  // Rejection sampling keeps every eight-digit value equally likely.
  let n
  do {
    n = crypto.getRandomValues(new Uint32Array(1))[0]
  } while (n >= 4200000000)
  return String(n % 100000000).padStart(8, '0')
}

export const ephemeral = async () => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, [
    'deriveBits',
  ])
  const publicKey = encode(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)))
  const agree = async (peer: string, room: string, secret: string) => {
    const publicPoint = await crypto.subtle.importKey(
      'raw',
      decode(peer),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    )
    const bits = await crypto.subtle.deriveBits(
      { name: 'ECDH', public: publicPoint },
      keys.privateKey,
      256
    )
    const base = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey'])
    const key = await crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: encoder.encode(secret),
        info: encoder.encode('transferio/v1/' + room),
      },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    )
    return {
      seal: async (type: string, sdp: string) => {
        const iv = crypto.getRandomValues(new Uint8Array(12))
        const cipher = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv, additionalData: encoder.encode(type) },
          key,
          encoder.encode(sdp)
        )
        return encode(new Uint8Array([...iv, ...new Uint8Array(cipher)]))
      },
      open: async (type: string, box: string) => {
        const bytes = decode(box)
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: encoder.encode(type) },
          key,
          bytes.slice(12)
        )
        return new TextDecoder().decode(plain)
      },
    }
  }
  return { publicKey, agree }
}

export const fingerprint = (sdp: string) => {
  const matches = [...sdp.matchAll(/^a=fingerprint:sha-256 ((?:[a-f\d]{2}:){31}[a-f\d]{2})\r?$/gim)]
  if (matches.length !== 1) throw new Error('Unexpected identity')
  return matches[0][1].toUpperCase()
}

export const digits = async (transcript: string) => {
  const sum = await hash('verify/' + transcript)
  const value = String(new DataView(sum.buffer).getUint32(0) % 1000000).padStart(6, '0')
  return value.slice(0, 3) + ' ' + value.slice(3)
}
export const proof = async (secret: string, context: string) => {
  const key = await crypto.subtle.importKey(
    'raw',
    decode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  return encode(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(context))))
}
