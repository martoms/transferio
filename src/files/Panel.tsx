import { memo, useEffect, useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { announce, files } from '../pairing/session'
import { Button } from '../ui/Button'
import { held, type Download as ReceivedFile } from './inbox'
import type { Progress } from './protocol'
import { FileName, sizeLabel } from './FileName'
import { Staged } from './Picker'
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
    const href = URL.createObjectURL(item.blob)
    setUrl(href)
    return () => URL.revokeObjectURL(href)
  }, [item.blob])
  const remove = () => {
    if (!window.confirm('Remove this file from Transferio? Save a copy first if you need it.'))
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
      <FileName file={item} />
      <div className="file-actions">
        <Button asChild variant="outline">
          <a href={url} download={item.name} aria-label={'Save file ' + item.name}>
            <Download aria-hidden="true" /> Save file
          </a>
        </Button>
        <Button variant="quiet" onClick={remove}>
          <Trash2 aria-hidden="true" /> Remove from Transferio
        </Button>
      </div>
    </li>
  )
})

export const FilePanel = () => {
  const { incoming, received } = inbox.useInbox()
  const { queue, sent, staged, warning } = outbox.useOutbox()
  if (!incoming && !received.length && !queue.length && !sent.length && !staged.length && !warning)
    return null
  return (
    <section className="files" aria-labelledby="file-heading">
      <div className="row">
        <h2 id="file-heading" tabIndex={-1}>
          Files
        </h2>
        {received.length > 0 && <p>{sizeLabel(held(received))} of 100 MiB received</p>}
      </div>
      <Staged />
      {received.length > 0 && (
        <p>Save files before closing this tab. Remove them here to free space.</p>
      )}
      <ul>
        {incoming && <Transfer item={incoming} receiving />}
        {queue.map((item, i) =>
          i === 0 ? (
            <Transfer key={item.id} item={item} />
          ) : (
            <li className="file-row" key={item.id}>
              <FileName file={item} />
              <span>Queued</span>
            </li>
          )
        )}
        {received.map((item) => (
          <Received key={item.id} item={item} />
        ))}
        {sent.map((item) => (
          <li className="file-row" key={'sent-' + item.id}>
            <FileName file={item} />
            <span>{item.delivered ? 'Delivered' : 'Read failed'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
