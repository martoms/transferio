// Accept complete, canonical invitations only. Never navigate to a decoded URL.
export function parseScanLink(raw: string, origin: string) {
  if (raw.length > 512 || raw !== raw.trim()) return
  const prefix = origin + '/#join='
  if (!raw.startsWith(prefix)) return
  const m = /^(\d{8})\.([A-Za-z0-9_-]{43})$/.exec(raw.slice(prefix.length))
  if (m) return { code: m[1], key: m[2] }
}
