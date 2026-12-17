import { useRef, useState } from 'react'
import { FolderOpen, UploadCloud, X } from 'lucide-react'
import { announce, files, useSession } from '../pairing/session'
import { Button } from '../ui/Button'
import { FileName } from './FileName'

const { outbox } = files

export const ChooseFiles = () => {
  const input = useRef<HTMLInputElement>(null)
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
        if (selected.length) outbox.stage(selected)
      }}
    >
      <UploadCloud aria-hidden="true" />
      <strong>{dragging ? 'Drop to add files' : 'Drag and drop files here'}</strong>
      <p>Review your selection before sending</p>
      <input
        hidden
        ref={input}
        type="file"
        multiple
        aria-label="Select files"
        onChange={(event) => {
          const selected = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          if (selected.length && ready) outbox.stage(selected)
        }}
      />
      <Button id="choose-files" disabled={!ready} onClick={() => input.current?.click()}>
        <FolderOpen aria-hidden="true" /> Choose files
      </Button>
    </div>
  )
}

export const Staged = () => {
  const staged = outbox.useOutbox((s) => s.staged)
  const warning = outbox.useOutbox((s) => s.warning)
  const supported = outbox.useOutbox((s) => s.supported)
  const ready = useSession((s) => s.phase === 'ready')
  if (!staged.length && !warning) return null
  const focusPicker = () => document.getElementById('choose-files')?.focus()
  return (
    <section className="staged" aria-label="Selected files">
      {warning && <p className="file-warning">{warning}</p>}
      {staged.length > 0 && (
        <>
          <ul>
            {staged.map((file) => (
              <li className="file-row" key={file.id}>
                <FileName file={file} />
                <Button
                  variant="quiet"
                  aria-label={'Unstage file ' + file.name}
                  onClick={() => {
                    outbox.unstage(file.id)
                    focusPicker()
                    announce('File removed from selection.')
                  }}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="row">
            <p>{staged.length} selected</p>
            <Button
              disabled={!ready || !supported}
              onClick={() => {
                outbox.send()
                focusPicker()
              }}
            >
              Send files
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
