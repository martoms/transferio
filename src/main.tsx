import { sweepTemporary } from './files/temporary'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './style.css'
import { App } from './App'
import { announce, begin, disconnect, enterOffline, launch, suspendPage } from './pairing/session'
import { parseEntry } from './pairing/signal'

const openPage = () => {
  if (location.hash === '#offline') {
    disconnect('')
    return
  }
  if (!location.hash) {
    launch()
    return
  }
  const entry = parseEntry(location.href)
  history.replaceState(null, '', location.pathname)
  if (entry) begin(entry)
  else disconnect('Invalid invitation. Ask for a new link.', 'error')
}
// Native bundles are already offline and update with the signed app. Do not serve stale bundle revisions.
const nativeBundle = ['transferio-offline.invalid', 'appassets.androidplatform.net'].includes(
  location.hostname
)
if (
  import.meta.env.PROD &&
  !nativeBundle &&
  'serviceWorker' in navigator &&
  window.isSecureContext
) {
  // Installation is optional; a storage policy or quota must not block pairing.
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
  })
}
void sweepTemporary()
openPage()
window.addEventListener('hashchange', (event) => {
  if (location.hash === '#offline') {
    enterOffline()
    return
  }
  if (!location.hash) {
    if (new URL(event.oldURL).hash === '#offline') begin()
    return
  }
  const entry = parseEntry(location.href)
  history.replaceState(null, '', location.pathname)
  if (!entry) {
    announce('Invalid invitation. Ask for a new link.')
    return
  }
  begin(entry, true)
})
window.addEventListener('pagehide', (event) => suspendPage(event.persisted))
window.addEventListener('pageshow', (event) => {
  if (event.persisted) begin()
})
createRoot(document.getElementById('root')!).render(<App />)
