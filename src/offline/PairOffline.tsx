import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Button } from '../ui/Button'
import { startOffline, disconnect, useSession } from '../pairing/session'
import { ScanCamera } from '../ui/ScanInvitation'
import { maxCode, unpack } from './codes'

export function PairOffline() {
  const [local, show] = useState('')
  const [raw, input] = useState('')
  const [error, report] = useState('')
  const [phase, change] = useState<'initial' | 'host' | 'guest' | 'waiting'>('initial')
  const [busy, block] = useState(false)
  const [link, keep] = useState<ReturnType<typeof startOffline>>()
  const status = useSession((s) => s.phase)
  useEffect(() => {
    if (status === 'error') {
      keep(undefined)
      show('')
      input('')
      change('initial')
      block(false)
    }
  }, [status])
  const reset = () => {
    disconnect()
    keep(undefined)
    show('')
    input('')
    report('')
    change('initial')
    block(false)
  }
  const doIt = async (action: () => Promise<void>) => {
    if (busy) return
    block(true)
    report('')
    try {
      await action()
    } catch {
      report(
        'Could not use this code. Check the complete code, device clocks and private network. Start again if it expired.'
      )
    } finally {
      block(false)
    }
  }
  const submit = (value: string) =>
    void doIt(async () => {
      const s = link ?? startOffline('guest')
      keep(s)
      const reply = await s.apply(value)
      input('')
      show(reply ?? '')
      change('waiting')
    })
  const scan = (value: string) => {
    if (busy || phase === 'waiting') return false
    try {
      const t = unpack(value)
      if (phase === 'host' ? !link?.matches(t) : t.type !== 'offer') return false
      submit(value)
      return true
    } catch {
      return false
    }
  }
  const scanControl = (
    <ScanCamera
      onScan={scan}
      manualInputId={phase === 'initial' ? 'offline-join' : 'offline-code'}
      scanHint={
        phase === 'host'
          ? 'Scan the offline reply on the other device.'
          : 'Scan the offline invitation on the other device.'
      }
      invalidHint="That is not a current offline code for this step. Scan the other device or enter its complete code."
    />
  )
  const verify = useSession((s) => s.digits)
  if (verify) return null
  return (
    <section className="panel compact">
      <h1>Pair offline</h1>
      <p>
        Keep both devices on the same private Wi-Fi or hotspot. No internet or network settings are
        needed if the devices can reach each other.
      </p>
      {phase !== 'waiting' && scanControl}
      {phase === 'initial' ? (
        <>
          <Button
            disabled={busy}
            onClick={() =>
              void doIt(async () => {
                const s = startOffline('host')
                keep(s)
                show(await s.offer())
                change('host')
              })
            }
          >
            Create offline invitation
          </Button>
          <Button
            id="offline-join"
            variant="outline"
            disabled={busy}
            onClick={() => {
              change('guest')
              report('')
            }}
          >
            Join offline invitation
          </Button>
          <a href="/">Use online pairing</a>
        </>
      ) : (
        <>
          {local && (
            <>
              <h2>{phase === 'host' ? '1. Share your invitation' : '2. Send this reply back'}</h2>
              <p>
                {phase === 'host'
                  ? 'Show the code to your other device, then enter its reply below.'
                  : 'Enter this reply on the device that created the invitation.'}{' '}
                These codes include local network addresses. Only share them in person or over a
                channel you trust.
              </p>
              {local.length <= 1850 ? (
                <QRCodeSVG
                  aria-label="Offline exchange QR"
                  role="img"
                  value={local}
                  level="M"
                  size={280}
                  marginSize={4}
                  style={{ maxWidth: '100%', height: 'auto' }}
                />
              ) : (
                <p>This code is too long for one QR. Use the text below.</p>
              )}
              <details>
                <summary>Show full text code</summary>
                <label>
                  Outgoing code
                  <textarea readOnly value={local} onFocus={(e) => e.currentTarget.select()} />
                </label>
              </details>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(local)
                  } catch {
                    report('Open Show full text code and copy the text manually.')
                  }
                }}
              >
                Copy {phase === 'host' ? 'invitation' : 'reply'}
              </Button>
            </>
          )}
          {phase !== 'waiting' && (
            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                submit(raw.trim())
              }}
            >
              <label>
                {phase === 'host' ? 'Enter reply' : 'Enter invitation'}
                <textarea
                  id="offline-code"
                  maxLength={maxCode}
                  value={raw}
                  onChange={(e) => input(e.target.value)}
                  required
                  autoCapitalize="off"
                  spellCheck={false}
                />
              </label>
              <Button type="submit" disabled={busy || !raw.trim()}>
                {phase === 'host' ? 'Connect devices' : 'Create reply'}
              </Button>
            </form>
          )}
          {phase === 'waiting' && (
            <p>
              {local
                ? 'Keep this screen open while the other device enters your reply.'
                : 'Waiting for a direct connection.'}
            </p>
          )}
          <Button variant="quiet" onClick={reset}>
            {status === 'error' ? 'Start again' : 'Cancel and start again'}
          </Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
