import { createRoot } from 'react-dom/client'
import { ArrowLeftRight, Wifi, Radio } from 'lucide-react'
import { ScanCamera } from './ui/ScanInvitation'
import { parseScanLink } from './pairing/scan-link'
import { Button } from './ui/Button'
import '@fontsource-variable/inter'
import './style.css'
import './android-home.css'

const online = 'https://transferio.martomz.com'
const scanOnline = (raw: string) => {
  if (!parseScanLink(raw, online)) return false
  // The Android host independently validates the exact URL before opening a trusted browser.
  location.assign(raw)
  return true
}

const AndroidHome = () => (
  <main className="android-start">
    <header>
      <ArrowLeftRight aria-hidden="true" /> <strong>Transferio</strong>
    </header>
    <section aria-labelledby="connect-title">
      <h1 id="connect-title">Pair your devices</h1>
      <p>Scan an online Transferio QR or open your workspace to share text and files.</p>
      <ScanCamera onScan={scanOnline} manualInputId="online-workspace" />
      <Button variant="outline" asChild>
        <a id="online-workspace" href={online + '/'}>
          <Wifi aria-hidden="true" /> Online workspace
        </a>
      </Button>
      <Button variant="outline" asChild>
        <a href="/#offline">
          <Radio aria-hidden="true" /> Pair offline
        </a>
      </Button>
      <p>Without internet? Choose Pair offline on both devices on the same local network.</p>
    </section>
  </main>
)
createRoot(document.getElementById('root')!).render(<AndroidHome />)
