import { z } from 'zod'

export const MiB = 1024 * 1024
export const maxFile = 50 * MiB
export const capacity = 100 * MiB
export const slots = 100
export const chunkSize = 32 * 1024

const base = { v: z.literal(1), id: z.uuid() }
const offset = z.int().min(0).max(maxFile)
const packet = z.discriminatedUnion('type', [
  z.strictObject({ v: z.literal(1), type: z.literal('files-ready'), active: z.uuid().nullable() }),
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
    const raw = atob(data)
    if (raw.length === length) return Uint8Array.from(raw, (c) => c.charCodeAt(0))
  } catch {
    // A malformed chunk must not advance the accepted offset.
  }
}
