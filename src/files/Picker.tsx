import { useRef } from 'react'
import { Paperclip, X } from 'lucide-react'
import { announce, files, useSession } from '../pairing/session'
import { Button } from '../ui/Button'
import { FileName } from './FileName'

const { outbox } = files

export const ChooseFiles = () => {
  const input = useRef<HTMLInputElement>(null)
  const supported = outbox.useOutbox((s) => s.supported)
  const ready = useSession((s) => s.phase === 'ready')
  if (!supported) return null
  return (
    <>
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
      <Button
        id="choose-files"
        variant="quiet"
        disabled={!ready}
        onClick={() => input.current?.click()}
      >
        <Paperclip aria-hidden="true" /> Choose files
      </Button>
    </>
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
