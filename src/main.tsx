import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './style.css'
import { Workspace } from './ui/Workspace'

createRoot(document.getElementById('root')!).render(
  <Workspace status="">
    <h1>Connect your devices</h1>
    <p>Pairing is unavailable in this build.</p>
  </Workspace>
)
