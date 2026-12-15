import { useEffect, useState } from 'react'
import { ArrowRight, Clock3, Copy, Link2, Plus, RotateCcw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { parseEntry, type Invitation } from '../pairing/signal'
import { announce, begin, extend } from '../pairing/session'
import { Button } from './Button'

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
    <div className="options">
      <div className="pair-code">
        <h2>Pairing code</h2>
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
      <Join />
    </div>
  )
}

const Timer = ({ invitation }: { invitation: Invitation }) => {
  const [now, tick] = useState(Date.now)
  const [busy, setBusy] = useState(false)
  const left = Math.max(0, Math.ceil((invitation.expires - now) / 1000))
  const warn = left <= 30 && left > 0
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
      {invitation.extensions < 10 && (
        <Button
          disabled={busy || !left}
          variant="quiet"
          onClick={async () => {
            setBusy(true)
            await extend()
            setBusy(false)
          }}
        >
          <Plus aria-hidden="true" />2 min
        </Button>
      )}
    </div>
  )
}

export const Invite = ({ invitation }: { invitation: Invitation }) => (
  <>
    <h1>Connect your devices</h1>
    <p>Scan with your phone’s camera or enter the pairing code on your other device.</p>
    <section className="panel invite">
      <div className="scan">
        <div className="frame">
          <QRCodeSVG
            role="img"
            aria-label="Invitation QR code"
            value={invitation.link}
            size={248}
            level="M"
            marginSize={4}
            bgColor="var(--qr-bg)"
            fgColor="var(--qr-ink)"
          />
        </div>
        <Timer invitation={invitation} />
      </div>
      <Actions invitation={invitation} />
    </section>
  </>
)

export const Retry = () => (
  <div className="panel compact">
    <Button id="new-pairing" onClick={() => begin()}>
      <RotateCcw aria-hidden="true" />
      New invitation
    </Button>
    <Join />
  </div>
)
