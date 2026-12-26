import { CircleHelp, LockKeyhole, Monitor, Moon, Sun, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './Button'

const themes = { System: Monitor, Light: Sun, Dark: Moon }
type Theme = keyof typeof themes

const preference = (): Theme => {
  try {
    const saved = localStorage.getItem('transferio.theme')
    if (saved === 'Dark' || saved === 'Light') return saved
  } catch {
    /* Storage can be disabled. */
  }
  return 'System'
}

const Appearance = () => {
  const [theme, select] = useState(preference)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('transferio.theme', theme)
    } catch {
      /* Use tab memory instead. */
    }
  }, [theme])
  return (
    <div className="themes flex" role="group" aria-label="Appearance">
      {Object.entries(themes).map(([name, Icon]) => (
        <Button
          variant="quiet"
          key={name}
          title={name}
          aria-label={name}
          aria-pressed={theme === name}
          onClick={() => select(name as Theme)}
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </div>
  )
}

const Help = () => {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <Button
        variant="quiet"
        className="help"
        aria-label="How it works"
        onClick={() => dialog.current?.showModal()}
      >
        <CircleHelp aria-hidden="true" />
        <span>How it works</span>
      </Button>
      <dialog ref={dialog} aria-labelledby="help-title">
        <div className="row">
          <h2 id="help-title">How it works</h2>
          <Button variant="quiet" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <ol>
          <li>
            Open Transferio on your computer. Scan its QR with your phone’s camera, open the invite
            link or enter the pairing code on the other device.
          </li>
          <li>
            Confirm on the device you’re joining from. For a QR code or invite link, compare all six
            digits first. For a pairing code, compare the security labels and enter the PIN shown on
            the other screen. The computer connects automatically.
          </li>
          <li>
            Choose or drop files to send immediately. Turn off Auto-accept transfers to review new
            files before downloading. Select Text to write a message. History opens when files or
            messages arrive.
          </li>
        </ol>
        <p>
          Use a private Wi-Fi network. Online pairing needs internet; offline pairing exchanges an
          invitation and a reply on a private LAN. Text and files travel directly between these
          tabs. Refreshing tries to reconnect and restore your work using temporary browser storage.
          Save important files first. Start over clears this tab and creates a new invitation.
        </p>
      </dialog>
    </>
  )
}

export const Workspace = ({
  children,
  status,
  noticeId,
}: {
  children: ReactNode
  status: string
  noticeId?: number
}) => (
  <>
    <header>
      <div className="bar row">
        <div className="brand flex items-center gap-2">
          <svg aria-hidden="true" viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="11" fill="currentColor" />
            <path
              d="M8 13h19l-5-5M28 23H9l5 5"
              stroke="var(--on-accent)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Transferio
        </div>
        <div className="tools flex items-center">
          <Help />
          <Appearance />
        </div>
      </div>
    </header>
    <main>
      {children}
      <p className="notice" role="status" aria-atomic="true">
        <span key={noticeId}>{status}</span>
      </p>
    </main>
    <footer className="flex items-center justify-center gap-2">
      <LockKeyhole aria-hidden="true" />
      Direct, encrypted transfers between your devices
    </footer>
  </>
)
