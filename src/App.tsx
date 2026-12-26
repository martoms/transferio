import { PairOffline } from './offline/PairOffline'
import { Conversation } from './text/Conversation'
import { history } from './text/history'
import { disconnect, files, useSession } from './pairing/session'
import { Button } from './ui/Button'
import { Workspace } from './ui/Workspace'
import { Headline, Invite } from './ui/Invitation'
import { Verification } from './ui/Verification'
import './pairing.css'

export const App = () => {
  const { phase, status, invitation, noticeId } = useSession()
  const hasItems = history.useHistory((s) => Boolean(s.items.length || s.draft))
  const received = files.inbox.useInbox((s) => s.received.length > 0)
  const sent = files.outbox.useOutbox((s) => s.sent.length > 0)
  return (
    <Workspace status={status} noticeId={noticeId}>
      {phase === 'ready' || phase === 'recovering' || hasItems || received || sent ? (
        <Conversation />
      ) : location.hash === '#offline' && phase !== 'verify' ? (
        <PairOffline />
      ) : phase === 'inviting' || phase === 'error' || phase === 'ended' ? (
        <Invite invitation={invitation} failed={phase === 'error'} />
      ) : phase === 'verify' ? (
        <Verification />
      ) : (
        <>
          {phase === 'loading' ? (
            <div className="hero">
              <Headline />
            </div>
          ) : (
            <h1>Connecting your devices…</h1>
          )}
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
