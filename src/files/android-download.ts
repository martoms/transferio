// Included only in the Android bundle. Never request native writes from untrusted URLs.
// Keep a Blob reference during the picker; no whole-file Base64 copy crosses the bridge.
interface SaveHost {
  postMessage(message: string): void
  onmessage: ((event: MessageEvent<string>) => void) | null
}
const host = (globalThis as typeof globalThis & { TransferioFileSave?: SaveHost })
  .TransferioFileSave
if (location.origin === 'https://appassets.androidplatform.net' && host) {
  const bridge = host
  let saving = false
  document.addEventListener(
    'click',
    async (event) => {
      const a = event.target instanceof Element ? event.target.closest('a[download]') : null
      if (!(a instanceof HTMLAnchorElement) || !a.href.startsWith('blob:' + location.origin + '/'))
        return
      event.preventDefault()
      if (saving) return
      saving = true
      try {
        const blob = await (await fetch(a.href)).blob()
        let offset = 0
        bridge.onmessage = async ({ data }) => {
          if (data !== 'next') {
            saving = false
            bridge.onmessage = null
            return
          }
          try {
            if (offset >= blob.size) {
              bridge.postMessage(JSON.stringify({ op: 'end' }))
              return
            }
            const bytes = new Uint8Array(await blob.slice(offset, offset + 32768).arrayBuffer())
            offset += bytes.length
            bridge.postMessage(
              JSON.stringify({ op: 'chunk', data: btoa(String.fromCharCode(...bytes)) })
            )
          } catch {
            bridge.postMessage(JSON.stringify({ op: 'abort' }))
          }
        }
        bridge.postMessage(JSON.stringify({ op: 'begin', name: a.download, size: blob.size }))
      } catch {
        saving = false
      }
    },
    true
  )
}
export {}
