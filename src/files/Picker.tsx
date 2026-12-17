import { useRef, useState } from 'react'
import { FolderOpen, UploadCloud } from 'lucide-react'
import { files, useSession } from '../pairing/session'
import { Button } from '../ui/Button'

const { outbox } = files

export const ChooseFiles = () => {
  const input = useRef<HTMLInputElement>(null)
  const warning = outbox.useOutbox((s) => s.warning)
  const supported = outbox.useOutbox((s) => s.supported)
  const ready = useSession((s) => s.phase === 'ready')
  const [dragging, setDragging] = useState(false)
  if (!supported) return <p>File sharing is unavailable. You can still use Text when connected.</p>
  return (
    <div
      className="drop-zone"
      data-dragging={dragging}
      onDragOver={(event) => {
        event.preventDefault()
        const canDrop = ready && event.dataTransfer.types.includes('Files')
        event.dataTransfer.dropEffect = canDrop ? 'copy' : 'none'
        setDragging(canDrop)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!ready) return
        const selected = Array.from(event.dataTransfer.files)
        if (selected.length) outbox.send(selected)
      }}
    >
      <UploadCloud aria-hidden="true" />
      <strong>{dragging ? 'Drop to send' : 'Drag and drop files here'}</strong>
      <p>Files send as soon as you choose or drop them.</p>
      <input
        hidden
        ref={input}
        type="file"
        multiple
        aria-label="Select files"
        onChange={(event) => {
          const selected = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          if (selected.length && ready) outbox.send(selected)
        }}
      />
      <Button id="choose-files" disabled={!ready} onClick={() => input.current?.click()}>
        <FolderOpen aria-hidden="true" /> Choose files
      </Button>
      {warning && <p className="file-warning">{warning}</p>}
    </div>
  )
}

export const AutoAccept = () => {
  const enabled = files.inbox.useInbox((s) => s.autoAccept)
  const recovering = useSession((s) => s.phase === 'recovering')
  return (
    <div className="auto-accept">
      <label>
        <input
          type="checkbox"
          checked={enabled}
          disabled={recovering}
          aria-describedby="receive-mode"
          onChange={(event) => files.inbox.useInbox.setState({ autoAccept: event.target.checked })}
        />
        Auto-accept transfers
      </label>
      <p id="receive-mode">
        {enabled
          ? 'Files download automatically. Large files use temporary browser storage.'
          : 'Review each new file before receiving it.'}
      </p>
    </div>
  )
}
