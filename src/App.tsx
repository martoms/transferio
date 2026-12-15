import { Check, X } from 'lucide-react'
import { Conversation } from './text/Conversation'
import { history } from './text/history'
import { approve, disconnect, files, useSession } from './pairing/session'
import { Button } from './ui/Button'
import { Workspace } from './ui/Workspace'
import { Invite } from './ui/Invitation'
import './pairing.css'

export const App = () => {
  const { phase, status, invitation, digits, approved, noticeId } = useSession()
  const hasItems = history.useHistory((s) => Boolean(s.items.length || s.draft))
  const received = files.inbox.useInbox((s) => s.received.length > 0)
  const sent = files.outbox.useOutbox((s) => s.sent.length > 0)
  return (
    <Workspace status={status} noticeId={noticeId}>
      {phase === 'ready' || phase === 'recovering' || hasItems || received || sent ? (
        <Conversation />
      ) : phase === 'inviting' || phase === 'error' || phase === 'ended' ? (
        <Invite invitation={invitation} failed={phase === 'error'} />
      ) : phase === 'verify' ? (
        <>
          <h1>Do the digits match?</h1>
          <p>Only confirm if you see the same six digits on both screens.</p>
          <section className="panel compact">
            <span className="code" role="group" aria-label="Verification digits">
              {digits}
            </span>
            <Button
              aria-disabled={approved}
              onClick={() => {
                if (!approved) approve()
              }}
            >
              <Check aria-hidden="true" />
              {approved ? 'Confirmed' : 'Codes match'}
            </Button>
            <Button
              variant="quiet"
              onClick={() => disconnect('Pairing declined. Get a new invitation to try again.')}
            >
              <X aria-hidden="true" />
              They don’t match
            </Button>
          </section>
        </>
      ) : (
        <>
          <h1>Connect your devices</h1>
          {phase !== 'loading' && (
            <Button variant="outline" onClick={() => disconnect()}>
              Cancel
            </Button>
          )}
        </>
      )}
    </Workspace>
  )
}
