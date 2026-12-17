import { memo, useEffect, useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { announce, files, useSession } from '../pairing/session'
import { Button } from '../ui/Button'
import { held, type Download as ReceivedFile } from './inbox'
import { bufferThreshold, type Progress } from './protocol'
import { FileAccess } from './FileAccess'
import { FileName, sizeLabel } from './FileName'
import { chooseDestination } from './destination'
import './files.css'

const { inbox, outbox } = files

const Transfer = ({ item, receiving = false }: { item: Progress; receiving?: boolean }) => {
  const label = receiving ? 'Receiving' : 'Sending'
  return (
    <li>
      <FileName file={item} />
      {item.needed !== undefined ? (
        <p className="file-warning">
          {receiving
            ? 'Paused. Remove ' +
              (item.needed ? 'at least ' + sizeLabel(item.needed) : 'one file') +
              ' from Transferio to continue.'
            : 'Paused. Waiting for space on the other device.'}
        </p>
      ) : (
        <div className="file-progress">
          <span>
            {label} {Math.floor((item.offset * 100) / (item.size || 1))}%
          </span>
          <progress aria-label={label + ' ' + item.name} max={item.size || 1} value={item.offset} />
        </div>
      )}
    </li>
  )
}

const Received = memo(({ item }: { item: ReceivedFile }) => {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!item.blob) return
    const href = URL.createObjectURL(item.blob)
    setUrl(href)
    return () => URL.revokeObjectURL(href)
  }, [item.blob])
  const remove = () => {
    if (
      !window.confirm(
        item.saved
          ? 'Remove this entry from History? Your saved file will stay on disk.'
          : 'Remove this file from Transferio? Save a copy first if you need it.'
      )
    )
      return
    inbox.remove(item.id)
    if (!inbox.useInbox.getState().incoming) announce('File removed from this tab.')
    requestAnimationFrame(() => {
      const target =
        document.getElementById('file-heading') ??
        document.getElementById('choose-files') ??
        document.getElementById('new-pairing')
      target?.focus()
    })
  }
  return (
    <li>
      <FileAccess
        item={item}
        source={item.saved ? item.preview : item.blob}
        handle={item.saved ? item.handle : undefined}
        downloaded={!item.saved}
        status={item.saved ? 'Saved' : undefined}
      />
      <div className="file-actions">
        {!item.saved && (
          <Button asChild variant="outline">
            <a href={url} download={item.name} aria-label={'Save file ' + item.name}>
              <Download aria-hidden="true" /> Save file
            </a>
          </Button>
        )}
        <Button variant="quiet" aria-label="Remove from Transferio" onClick={remove}>
          <Trash2 aria-hidden="true" /> Remove
        </Button>
      </div>
    </li>
  )
})

export const ActiveTransfers = () => {
  const incoming = inbox.useInbox((s) => s.incoming)
  const queue = outbox.useOutbox((s) => s.queue)
  const ready = useSession((s) => s.phase === 'ready')
  if (!incoming && !queue.length) return null
  return (
    <section className="files active-transfers" aria-label="Active transfers">
      <ul>
        {incoming &&
          (incoming.phase === 'receiving' ? (
            <Transfer item={incoming} receiving />
          ) : (
            <li className="offer">
              <strong>{incoming.phase === 'saving' ? 'Saving…' : 'Incoming file'}</strong>
              <FileName file={incoming} />
              {incoming.phase === 'offered' && (
                <>
                  {incoming.error && <p className="file-warning">{incoming.error}</p>}
                  {!chooseDestination && (
                    <p>Your browser will request a download when the file arrives.</p>
                  )}
                  {(!chooseDestination || incoming.error) && incoming.size > bufferThreshold && (
                    <p>
                      This download uses temporary browser storage. Remove it from History after
                      saving. If the tab closes unexpectedly, Transferio will try to clear the copy
                      on your next visit.
                    </p>
                  )}
                  <div className="file-actions">
                    <Button
                      disabled={!ready}
                      onClick={() => void inbox.accept(incoming.id, chooseDestination)}
                    >
                      <Download aria-hidden="true" />{' '}
                      {chooseDestination ? 'Accept and save' : 'Accept and download'}
                    </Button>
                    {incoming.error && chooseDestination && (
                      <Button
                        variant="outline"
                        disabled={!ready}
                        onClick={() => void inbox.accept(incoming.id)}
                      >
                        Accept and download
                      </Button>
                    )}
                    <Button
                      variant="quiet"
                      disabled={!ready}
                      onClick={() => inbox.decline(incoming.id)}
                    >
                      Decline
                    </Button>
                  </div>
                </>
              )}
              {incoming.phase === 'choosing' && <p>Choose a save location…</p>}
            </li>
          ))}
        {queue.map((item, i) =>
          i === 0 && (item.started || item.needed !== undefined) ? (
            <Transfer key={item.id} item={item} />
          ) : (
            <li className="file-row" key={item.id}>
              <FileName file={item} />
              <span>{i === 0 ? 'Waiting for acceptance' : 'Queued'}</span>
            </li>
          )
        )}
      </ul>
    </section>
  )
}

export const FileHistory = () => {
  const received = inbox.useInbox((s) => s.received)
  const sent = outbox.useOutbox((s) => s.sent)
  return (
    <section className="files" aria-labelledby="file-heading">
      <h3 id="file-heading" tabIndex={-1}>
        Received files
      </h3>
      {!received.length && <p>No files received yet.</p>}
      {received.some((item) => !item.saved) && (
        <p>
          {sizeLabel(held(received))} of 100 MiB buffered. If a download didn’t start, choose Save
          file.
        </p>
      )}
      {received.some((item) => item.dispose) && (
        <p>
          Large files use temporary browser storage. Once downloads finish, remove their entries to
          free space.
        </p>
      )}
      <ul>
        {received.map((item) => (
          <Received key={item.id} item={item} />
        ))}
      </ul>
      {!!sent.length && (
        <>
          <h3>Sent files</h3>
          <ul>
            {sent.map((item) => (
              <li key={item.id}>
                <FileAccess
                  item={item}
                  source={item.source}
                  status={item.delivered ? 'Delivered' : item.skipped ? 'Not saved' : 'Read failed'}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
