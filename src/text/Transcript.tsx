import { Copy, RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { announce, useSession, write } from '../pairing/session'
import { Button } from '../ui/Button'
import { history } from './history'

const copy = async (text: string, denied: (value: boolean) => void, button: HTMLButtonElement) => {
  try {
    await navigator.clipboard.writeText(text)
    denied(false)
    announce('Message copied.')
  } catch {
    denied(true)
    const content = button.closest('li')?.querySelector('pre')
    const selection = window.getSelection()
    if (content && selection) {
      const range = document.createRange()
      range.selectNodeContents(content)
      selection.removeAllRanges()
      selection.addRange(range)
    }
    announce('Clipboard unavailable. Select the text and copy it manually.')
  }
}

const CopyAction = ({ text }: { text: string }) => {
  const [denied, setDenied] = useState(false)
  return (
    <>
      <Button variant="quiet" onClick={(event) => copy(text, setDenied, event.currentTarget)}>
        <Copy aria-hidden="true" />
        Copy
      </Button>
      {denied && <p>Use your device’s Copy command on the selected message.</p>}
    </>
  )
}

export const Transcript = () => {
  const items = history.useHistory((s) => s.items)
  const ready = useSession((s) => s.phase === 'ready')
  const clear = () => {
    if (!window.confirm('Clear all messages in this tab? You can’t undo this.')) return
    history.clear()
    document.getElementById('history')?.focus()
    announce('History cleared in this tab.')
  }
  return (
    <section className="transcript" aria-labelledby="history">
      <div className="row">
        <h2 id="history" tabIndex={-1}>
          Text history
        </h2>
        {items.length > 0 && (
          <Button variant="quiet" onClick={clear}>
            Clear all
          </Button>
        )}
      </div>
      {!items.length ? (
        <p>Messages you send and receive will appear here.</p>
      ) : (
        <ol>
          {[...items].reverse().map(({ id, state, text }) => (
            <li key={(state === 'received' ? 'in-' : 'out-') + id}>
              <div className="row">
                <strong>{state === 'received' ? 'Received' : 'You'}</strong>
                {state !== 'received' && (
                  <span>{state === 'pending' ? 'Unconfirmed' : 'Delivered'}</span>
                )}
              </div>
              <pre tabIndex={0} dir="auto">
                {text}
              </pre>
              <div className="message-actions flex items-center flex-wrap">
                {state === 'pending' && ready && (
                  <Button
                    variant="quiet"
                    onClick={(event) => {
                      const copyButton = event.currentTarget.nextElementSibling
                      if (copyButton instanceof HTMLButtonElement) copyButton.focus()
                      announce(
                        history.retry(id, write)
                          ? 'Retried. Waiting for a receipt.'
                          : 'Could not retry.'
                      )
                    }}
                  >
                    <RefreshCw aria-hidden="true" />
                    Retry
                  </Button>
                )}
                <CopyAction text={text} />
                <Button
                  variant="quiet"
                  onClick={() => {
                    if (window.confirm('Remove this message from this tab?')) {
                      history.remove(id, state === 'received' ? 'received' : 'sent')
                      document.getElementById('history')?.focus()
                      announce('Message removed from this tab.')
                    }
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
