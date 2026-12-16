import { Copy, RefreshCw, RotateCcw, SendHorizontal, Trash2, Unplug } from 'lucide-react'
import { useState } from 'react'
import {
  announce,
  begin,
  disconnect,
  files,
  startOver,
  useSession,
  write,
} from '../pairing/session'
import { ChooseFiles } from '../files/Picker'
import { FilePanel } from '../files/Panel'
import { Button } from '../ui/Button'
import { history } from './history'
import './conversation.css'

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

const Composer = () => {
  const draft = history.useHistory((s) => s.draft)
  const ready = useSession((s) => s.phase === 'ready')
  const send = () => {
    if (ready) announce(history.send(write))
  }
  return (
    <form
      className="panel composer"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <div className="row">
        <label htmlFor="message">Message</label>
        <ChooseFiles />
      </div>
      <textarea
        id="message"
        dir="auto"
        rows={4}
        placeholder="Type or paste text here"
        value={draft}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => history.draft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.ctrlKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            send()
          }
        }}
      />
      <div className="row">
        <p>Ctrl + Enter to send</p>
        <Button type="submit" disabled={!draft || !ready}>
          <SendHorizontal aria-hidden="true" />
          Send
        </Button>
      </div>
    </form>
  )
}

export const Conversation = () => {
  const phase = useSession((s) => s.phase)
  const missingFiles = useSession((s) => s.missingFiles)
  const cacheStatus = useSession((s) => s.cacheStatus)
  const { items, draft } = history.useHistory()
  const ended = phase === 'ended' || phase === 'error'
  const leave = () => {
    const { staged, queue } = files.outbox.useOutbox.getState()
    if (
      (staged.length || queue.length || files.inbox.useInbox.getState().incoming) &&
      !window.confirm('Disconnect and discard unfinished file transfers and selections?')
    )
      return
    disconnect()
  }
  const ready = phase === 'ready'
  const clear = () => {
    if (!window.confirm('Clear all messages in this tab? You can’t undo this.')) return
    history.clear()
    document.getElementById(ended ? 'new-pairing' : 'history')?.focus()
    announce('History cleared in this tab.')
  }
  return (
    <div className="conversation">
      <div className="row">
        <h1>{ended ? 'Connection ended' : ready ? 'Devices connected' : 'Reconnecting…'}</h1>
        {ended ? (
          <Button id="new-pairing" onClick={() => begin()}>
            New pairing
          </Button>
        ) : (
          <Button variant="outline" onClick={leave}>
            <Unplug aria-hidden="true" />
            Disconnect
          </Button>
        )}
      </div>
      {(!ended || draft) && <Composer />}
      {missingFiles && (
        <p role="alert">
          Some files couldn’t be restored. Select them again or ask the other device to resend them.
        </p>
      )}
      <FilePanel />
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
      <div className="lifetime">
        <p aria-live="polite">
          {ended
            ? 'Save anything you need before leaving this page.'
            : cacheStatus === 'saving'
              ? 'Preparing files for refresh. Keep this tab open.'
              : cacheStatus === 'limited'
                ? 'Some files won’t survive a refresh. Save them first.'
                : 'Refresh to reconnect. Save important files before closing this tab.'}
        </p>
        {!ended && (
          <Button variant="quiet" onClick={startOver}>
            <RotateCcw aria-hidden="true" />
            Start over
          </Button>
        )}
      </div>
    </div>
  )
}
