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
    <footer className="workspace-footer">
      <span className="footer-note">
        <LockKeyhole aria-hidden="true" />
        Direct, encrypted transfers between your devices
      </span>
      <a
        className="source-link"
        href="https://github.com/martoms/transferio"
        target="_blank"
        rel="noopener noreferrer"
        title="Opens in a new tab"
      >
        {/* GitHub mark from Primer Octicons; see /octicons-license.txt. */}
        <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="currentColor">
          <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656" />
        </svg>
        Source on GitHub<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </footer>
  </>
)
