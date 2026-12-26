import { useEffect, useState } from 'react'
import { ArrowRight, Clock3, Copy, Link2, Plus, RotateCcw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { parseEntry, type Invitation } from '../pairing/signal'
import { announce, begin, extend } from '../pairing/session'
import { Button } from './Button'
import { TransferArt } from './TransferArt'
import { ScanInvitation } from './ScanInvitation'

const Join = () => {
  const [value, set] = useState('')
  const [invalid, error] = useState(false)
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        const entry = parseEntry(value.trim())
        if (!entry) {
          error(true)
          return
        }
        set('')
        begin(entry)
      }}
    >
      <label htmlFor="join">Have a code or link?</label>
      <div className="join">
        <input
          id="join"
          required
          maxLength={512}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            set(e.target.value)
            error(false)
          }}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'invalid' : undefined}
          placeholder="Enter code or paste link"
        />
        <Button type="submit">
          Join
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
      {invalid && (
        <p id="invalid" role="alert">
          Enter eight digits or a Transferio invite link.
        </p>
      )}
    </form>
  )
}

const Actions = ({ invitation }: { invitation: Invitation }) => {
  const [fallback, show] = useState('')
  const copy = async (text: string, name: string) => {
    try {
      await navigator.clipboard.writeText(text)
      show('')
      announce(name + ' copied.')
    } catch {
      show(text)
      announce('Select the invitation and copy it manually.')
    }
  }
  const { code, link } = invitation
  return (
    <div className="pair-code">
      <h3>Pairing code</h3>
      <div className="row">
        <span className="code" role="group" aria-label="Pairing code">
          {code.slice(0, 4)} {code.slice(4)}
        </span>
        <Button
          className="icon"
          aria-label="Copy pairing code"
          variant="quiet"
          onClick={() => copy(code, 'Pairing code')}
        >
          <Copy aria-hidden="true" />
        </Button>
      </div>
      <Button variant="outline" className="w-full" onClick={() => copy(link, 'Invite link')}>
        <Link2 aria-hidden="true" />
        Copy invite link
      </Button>
      {fallback && (
        <input
          className="w-full mt-2"
          aria-label="Select invitation to copy"
          readOnly
          value={fallback}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  )
}

const Timer = ({ invitation }: { invitation: Invitation }) => {
  const [now, tick] = useState(Date.now)
  const [busy, setBusy] = useState(false)
  const left = Math.max(0, Math.ceil((invitation.expires - now) / 1000))
  const warn = left <= 30 && left > 0
  const limit = invitation.extensions >= 10
  const unavailable = busy || !left || limit
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (warn)
      announce(
        invitation.extensions < 10
          ? 'Invitation expires soon. Add two minutes if needed.'
          : 'Invitation expires soon. Create another when it expires.'
      )
  }, [warn, invitation.extensions])
  return (
    <div className="timer flex items-center justify-center flex-wrap">
      <span className="inline-flex items-center gap-2" role="timer">
        <Clock3 aria-hidden="true" />
        Expires in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </span>
      <Button
        aria-disabled={unavailable}
        aria-label={limit ? 'Extension limit reached' : 'Add 2 minutes to invitation'}
        variant="quiet"
        onClick={async () => {
          if (unavailable) return
          setBusy(true)
          try {
            await extend()
          } finally {
            setBusy(false)
          }
        }}
      >
        {limit ? (
          'Extension limit reached'
        ) : (
          <>
            <Plus aria-hidden="true" />2 min
          </>
        )}
      </Button>
    </div>
  )
}

export const Headline = () => (
  <div className="intro">
    <h1>
      Send <span>text and files</span> between devices.
    </h1>
    <p>Share links, photos and documents directly between browsers. No account or app needed.</p>
    <TransferArt />
  </div>
)

export const Invite = ({ invitation, failed }: { invitation?: Invitation; failed: boolean }) => (
  <div className={invitation ? 'hero' : undefined}>
    {invitation ? <Headline /> : <h1>{failed ? 'Unable to pair' : 'Connection ended'}</h1>}
    <section className={invitation ? 'panel invite' : 'panel compact'}>
      {invitation ? (
        <>
          <div className="scan-intro">
            <h2>Pair your devices</h2>
            <p>Scan with your phone’s camera or use the pairing code.</p>
            <ScanInvitation />
          </div>
          <div className="scan">
            <div className="frame">
              <QRCodeSVG
                role="img"
                aria-label="Invitation QR code"
                value={invitation.link}
                size={210}
                level="M"
                marginSize={4}
                bgColor="var(--qr-bg)"
                fgColor="var(--qr-ink)"
              />
            </div>
            <Timer invitation={invitation} />
          </div>
          <Actions invitation={invitation} />
        </>
      ) : (
        <Button id="new-pairing" onClick={() => begin()}>
          <RotateCcw aria-hidden="true" />
          New invitation
        </Button>
      )}
      {/* Expiry removes only our invitation. Keep the other device's input mounted. */}
      {!invitation && <ScanInvitation />}
      <Join />
      <a href="#offline">Pair offline instead</a>
    </section>
  </div>
)
