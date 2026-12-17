import { mediaType } from './media'
import * as Tooltip from '@radix-ui/react-tooltip'
import {
  File,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
} from 'lucide-react'
import { memo, useEffect, useRef, useState } from 'react'
import { MiB, type FileInfo } from './protocol'

export const sizeLabel = (bytes: number) => {
  if (bytes < 1024) return bytes + (bytes === 1 ? ' byte' : ' bytes')
  const unit = bytes < MiB ? 1024 : bytes < 1024 * MiB ? MiB : 1024 * MiB
  return (
    Math.ceil((bytes * 10) / unit) / 10 + (unit === MiB ? ' MiB' : unit === 1024 ? ' KiB' : ' GiB')
  )
}

const iconFor = (name: string) => {
  const media = mediaType(name)
  if (media === 'image') return FileImage
  if (media === 'video') return FileVideo
  if (/\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(name)) return FileAudio
  if (/\.(zip|tar|gz|7z|rar)$/i.test(name)) return FileArchive
  if (/\.(csv|xlsx?|ods)$/i.test(name)) return FileSpreadsheet
  if (/\.(pdf|docx?|txt|md|odt|rtf|pptx?)$/i.test(name)) return FileText
  if (/\.(js|tsx?|css|html|json|xml|py|svg)$/i.test(name)) return FileCode
  return File
}

const Preview = ({ name, source }: { name: string; source?: Blob }) => {
  const Icon = iconFor(name)
  const target = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!target.current || !source || (Icon !== FileImage && Icon !== FileVideo)) return
    const href = URL.createObjectURL(source)
    const observer = new IntersectionObserver(([entry]) => setUrl(entry.isIntersecting ? href : ''))
    observer.observe(target.current)
    return () => {
      observer.disconnect()
      URL.revokeObjectURL(href)
    }
  }, [Icon, source])
  const failed = () => setUrl('')
  return (
    <span className="file-icon" ref={target} aria-hidden="true">
      {!url ? (
        <Icon />
      ) : Icon === FileVideo ? (
        <video muted playsInline preload="metadata" src={url + '#t=0.1'} onError={failed} />
      ) : (
        <img alt="" src={url} onError={failed} />
      )}
    </span>
  )
}

export const FileName = memo(({ file, source }: { file: FileInfo; source?: Blob }) => (
  <div className="file-name">
    <Preview name={file.name} source={source} />
    <Tooltip.Provider delayDuration={300}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <bdi tabIndex={0}>{file.name}</bdi>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="name-tip" sideOffset={6} collisionPadding={12}>
            <bdi>{file.name}</bdi>
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
    <span>{sizeLabel(file.size)}</span>
  </div>
))
