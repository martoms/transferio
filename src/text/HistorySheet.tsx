import { History, Files, MessageSquare } from 'lucide-react'
import { FileHistory } from '../files/Panel'
import { files, useSession } from '../pairing/session'
import { Button } from '../ui/Button'
import { Sheet, SheetClose, SheetContent, SheetTrigger } from '../ui/Sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs'
import { history, usePanel } from './history'
import { Transcript } from './Transcript'

export const HistorySheet = () => {
  const section = usePanel((s) => s.section)
  const received = files.inbox.useInbox((s) => s.received.length)
  const sent = files.outbox.useOutbox((s) => s.sent.length)
  const count = received + sent
  const texts = history.useHistory((s) => s.items.length)
  const offered = files.inbox.useInbox((s) => s.incoming?.phase === 'offered')
  const { status, noticeId } = useSession()
  return (
    <Sheet
      open={!!section}
      onOpenChange={(open) =>
        usePanel.setState({ section: open ? (count || !texts ? 'files' : 'text') : undefined })
      }
    >
      <SheetTrigger asChild>
        <Button
          variant="outline"
          aria-label={'History, ' + count + ' files, ' + texts + ' messages'}
        >
          <History aria-hidden="true" /> History <span className="count">{count + texts}</span>
        </Button>
      </SheetTrigger>
      <SheetContent title="Transfer history">
        <p role="status" aria-atomic="true" className="sheet-status">
          <span key={noticeId}>{status}</span>
        </p>
        {offered && (
          <SheetClose asChild>
            <Button>Review incoming file</Button>
          </SheetClose>
        )}
        <Tabs defaultValue={section}>
          <TabsList aria-label="History">
            <TabsTrigger value="files">
              <Files aria-hidden="true" />
              Files ({count})
            </TabsTrigger>
            <TabsTrigger value="text">
              <MessageSquare aria-hidden="true" />
              Text ({texts})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="files">
            <FileHistory />
          </TabsContent>
          <TabsContent value="text">
            <Transcript />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
