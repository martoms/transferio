import { z } from 'zod'

export const MiB = 1024 * 1024
export const bufferThreshold = 50 * MiB
export const capacity = 100 * MiB
export const slots = 100
export const chunkSize = 32 * 1024

export const batchSize = 8 * chunkSize
export const batchEnd = (offset: number, size: number) =>
  Math.min(size, offset + (batchSize - (offset % batchSize)))

export const encodeChunk = (bytes: Uint8Array) => {
  if ('toBase64' in bytes && typeof bytes.toBase64 === 'function') return bytes.toBase64() as string
  return btoa(String.fromCharCode(...bytes))
}

const base = { v: z.literal(1), id: z.uuid() }
const offset = z.int().nonnegative()
const packet = z.discriminatedUnion('type', [
  z.strictObject({ v: z.literal(2), type: z.literal('files-ready'), active: z.uuid().nullable() }),
  z.strictObject({
    ...base,
    type: z.literal('file-offer'),
    name: z.string().min(1).max(255),
    size: offset,
  }),
  z.strictObject({ ...base, type: z.literal('file-next'), offset }),
  z.strictObject({ ...base, type: z.literal('file-full'), needed: offset }),
  z.strictObject({
    ...base,
    type: z.literal('file-chunk'),
    offset,
    data: z
      .string()
      .min(4)
      .max(4 * Math.ceil(chunkSize / 3)),
  }),
  z.strictObject({ ...base, type: z.literal('file-done') }),
  z.strictObject({ ...base, type: z.literal('file-skip') }),
  z.strictObject({ ...base, type: z.literal('file-stop') }),
])

export type Packet = z.infer<typeof packet>
export type FileInfo = { id: string; name: string; size: number }
export type Progress = FileInfo & { offset: number; needed?: number }
export type Emit = (data: Packet) => void
export type Notify = (status: string) => void

export const parse = (input: unknown) => packet.safeParse(input).data

// A peer supplies a display name, never a path, URL or MIME type.
export const safeName = (name: string) => {
  const clean = name
    .replace(/[\p{Cc}\p{Cf}\p{Cs}<>:"/\\|?*]/gu, '_')
    .trim()
    .replace(/[. ]+$/, '')
  if (!clean) return 'download'
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(clean)
    ? '_' + clean.slice(0, 254)
    : clean
}

export const decodeChunk = (data: string, length: number) => {
  if (data.length !== 4 * Math.ceil(length / 3)) return
  try {
    if ('fromBase64' in Uint8Array && typeof Uint8Array.fromBase64 === 'function') {
      const bytes = Uint8Array.fromBase64(data) as Uint8Array<ArrayBuffer>
      if (bytes.length === length) return bytes
      return
    }
    const raw = atob(data)
    if (raw.length !== length) return
    const bytes = new Uint8Array(length)
    for (let i = 0; i < length; i++) bytes[i] = raw.charCodeAt(i)
    return bytes
  } catch {
    // A malformed chunk must not advance the accepted offset.
  }
}
