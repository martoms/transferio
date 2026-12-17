import { sweepTemporary } from './files/temporary'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './style.css'
import { App } from './App'
import { announce, begin, disconnect, launch, suspendPage } from './pairing/session'
import { parseEntry } from './pairing/signal'

const openPage = () => {
  if (!location.hash) {
    launch()
    return
  }
  const entry = parseEntry(location.href)
  history.replaceState(null, '', location.pathname)
  if (entry) begin(entry)
  else disconnect('Invalid invitation. Ask for a new link.', 'error')
}
void sweepTemporary()
openPage()
window.addEventListener('hashchange', () => {
  if (!location.hash) return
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
