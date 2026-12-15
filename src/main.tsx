import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './style.css'
import { App } from './App'
import { announce, begin, disconnect, files } from './pairing/session'
import { parseEntry } from './pairing/signal'
import { history as messages } from './text/history'

const launch = () => {
  if (!location.hash) {
    begin()
    return
  }
  const entry = parseEntry(location.href)
  history.replaceState(null, '', location.pathname)
  if (entry) begin(entry)
  else disconnect('Invalid invitation. Ask for a new link.', 'error')
}
launch()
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
window.addEventListener('pagehide', () => {
  disconnect()
  files.reset()
  messages.reset()
})
createRoot(document.getElementById('root')!).render(<App />)
