import * as Dialog from '@radix-ui/react-dialog'
import { FolderOpen, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../ui/Button'
import { FileName } from './FileName'
import { mediaType } from './media'
import type { FileInfo } from './protocol'

type LocalFile = { name: string; blob: Blob }
type Browse = (options: {
  startIn?: FileSystemFileHandle | 'downloads'
}) => Promise<FileSystemFileHandle[]>
type Access = {
  item: FileInfo
  source?: Blob
  handle?: FileSystemFileHandle
  downloaded?: boolean
  status?: string
}

const Preview = ({ name, blob }: LocalFile) => {
  const [url, setUrl] = useState('')
  const [text, setText] = useState<string>()
  const [failed, setFailed] = useState(false)
  const media = mediaType(name)
  const audio = /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(name)
  const pdf = /\.pdf$/i.test(name)
  const plain = /\.(txt|md|csv|json|log|xml|html?|svg|css|js|ts)$/i.test(name)
  useEffect(() => {
    if (plain) {
      let live = true
      void blob
        .slice(0, 65536)
        .text()
        .then(
          (value) => {
            if (live) setText(value)
          },
          () => {
            if (live) setFailed(true)
          }
        )
      return () => {
        live = false
      }
    }
    // Use media elements, never navigate to a peer-supplied MIME type or URL.
    const href = URL.createObjectURL(
      blob.slice(0, blob.size, pdf ? 'application/pdf' : 'application/octet-stream')
    )
    setUrl(href)
    return () => URL.revokeObjectURL(href)
  }, [blob, plain, pdf])
  const fail = () => setFailed(true)
  if (failed) return <p>Couldn’t read this file. Open the local copy on your device.</p>
  if (plain)
    return (
      <>
        <pre>{text}</pre>
        {blob.size > 65536 && <p>Showing the first 64 KiB.</p>}
      </>
    )
  if (!url) return null
  if (media === 'image') return <img alt={name} src={url} onError={fail} />
  if (media === 'video') return <video src={url} playsInline controls onError={fail} />
  if (audio) return <audio src={url} controls onError={fail} />
  if (pdf)
    return (
      <Button asChild>
        <a href={url} target="_blank" rel="noopener noreferrer">
          View PDF in a new tab
        </a>
      </Button>
    )
  return <p>This format needs a compatible app. Open the saved copy on your device.</p>
}

export const FileAccess = ({ item, source, handle, downloaded, status }: Access) => {
  const [view, setView] = useState<LocalFile | string>()
  const trigger = useRef<HTMLButtonElement>(null)
  // Handle Escape before the sheet, including the first frame before Radix
  // registers the nested dialog with its document-level dismissal handler.
  useLayoutEffect(() => {
    if (!view) return
    const closePreview = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      event.stopPropagation()
      setView(undefined)
    }
    window.addEventListener('keydown', closePreview, true)
    return () => window.removeEventListener('keydown', closePreview, true)
  }, [view])
  const folderLabel = handle || downloaded ? 'Open folder' : 'Locate file manually'
  const guide = downloaded
    ? 'Open your browser’s Downloads and choose Show in folder. On a phone, check Downloads in the Files app.'
    : 'Open your file manager and go to the folder where you keep this file.'
  const browse = async () => {
    const browser = window as Window & { showOpenFilePicker?: Browse }
    if (!browser.showOpenFilePicker) return setView(guide)
    try {
      const [selected] = await browser.showOpenFilePicker({
        startIn: handle ?? (downloaded ? 'downloads' : undefined),
      })
      if (selected) setView({ name: selected.name, blob: await selected.getFile() })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setView(guide)
    }
  }
  const open = async () => {
    try {
      const blob = handle ? await handle.getFile() : source
      if (blob) return setView({ name: item.name, blob })
      await browse()
    } catch {
      setView('The original file is no longer available. Use Open folder to locate it.')
    }
  }
  return (
    <>
      <div className="file-row">
        <FileName
          file={item}
          source={source}
          onOpen={(target) => {
            trigger.current = target
            void open()
          }}
        />
        {status && <span>{status}</span>}
        <Button
          variant="quiet"
          aria-label={folderLabel + ' for ' + item.name}
          title={folderLabel + ' in file picker'}
          onClick={(event) => {
            trigger.current = event.currentTarget
            void browse()
          }}
        >
          <FolderOpen aria-hidden="true" />
        </Button>
      </div>
      <Dialog.Root
        open={!!view}
        onOpenChange={(open) => {
          if (!open) setView(undefined)
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay" />
          <Dialog.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              trigger.current?.focus()
            }}
            className="file-view"
            aria-describedby={undefined}
          >
            <div className="row">
              <Dialog.Title>
                <bdi>{typeof view === 'object' ? view.name : item.name}</bdi>
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="quiet" aria-label="Close file">
                  <X aria-hidden="true" />
                </Button>
              </Dialog.Close>
            </div>
            {typeof view === 'object' ? <Preview {...view} /> : <p>{view}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
