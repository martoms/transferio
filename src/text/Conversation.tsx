import { Files, MessageSquare, RotateCcw, SendHorizontal, Unplug } from 'lucide-react'
import {
  announce,
  begin,
  disconnect,
  files,
  startOver,
  useSession,
  write,
} from '../pairing/session'
import { AutoAccept, ChooseFiles } from '../files/Picker'
import { ActiveTransfers } from '../files/Panel'
import { Button } from '../ui/Button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs'
import { HistorySheet } from './HistorySheet'
import { history } from './history'
import './conversation.css'

const Composer = () => {
  const draft = history.useHistory((s) => s.draft)
  const ready = useSession((s) => s.phase === 'ready')
  const send = () => {
    if (ready) announce(history.send(write))
  }
  return (
    <form
      className="message-form"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <div className="row">
        <label htmlFor="message">Message</label>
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
  const draft = history.useHistory((s) => s.draft)
  const ended = phase === 'ended' || phase === 'error'
  const leave = () => {
    const { queue } = files.outbox.useOutbox.getState()
    if (
      (queue.length || files.inbox.useInbox.getState().incoming) &&
      !window.confirm('Disconnect and discard unfinished file transfers?')
    )
      return
    disconnect()
  }
  const ready = phase === 'ready'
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
      <ActiveTransfers />
      <div className="panel composer">
        <Tabs defaultValue={ended ? 'text' : 'files'} key={ended ? 'ended' : 'connected'}>
          <div className="row composer-tools">
            {!ended && (
              <TabsList aria-label="Send">
                <TabsTrigger value="files">
                  <Files aria-hidden="true" />
                  Files
                </TabsTrigger>
                <TabsTrigger value="text">
                  <MessageSquare aria-hidden="true" />
                  Text
                </TabsTrigger>
              </TabsList>
            )}
            <HistorySheet />
          </div>
          {!ended && (
            <TabsContent value="files" className="files">
              <ChooseFiles />
            </TabsContent>
          )}
          {(!ended || draft) && (
            <TabsContent value="text">
              <Composer />
            </TabsContent>
          )}
        </Tabs>
        {!ended && <AutoAccept />}
      </div>
      {missingFiles && (
        <p role="alert">
          Some files couldn’t be restored. Select them again or ask the other device to resend them.
        </p>
      )}
      <div className="lifetime">
        <p aria-live="polite">
          {ended
            ? 'Save anything you need before leaving this page.'
            : cacheStatus === 'saving'
              ? 'Preparing files for refresh. Keep this tab open.'
              : cacheStatus === 'limited'
                ? 'Some files won’t survive a refresh. Keep this tab open until saving finishes.'
                : location.hash === '#offline'
                  ? 'Keep both tabs open. Refreshing ends this offline connection.'
                  : 'Refresh to reconnect. History stays in this tab.'}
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
