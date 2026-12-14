import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './style.css'
import { App } from './App'
import { announce, begin, disconnect } from './pairing/session'
import { parseEntry } from './pairing/signal'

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
  if (window.confirm('End the current pairing and join another device?')) begin(entry)
})
window.addEventListener('pagehide', () => disconnect())
createRoot(document.getElementById('root')!).render(<App />)
