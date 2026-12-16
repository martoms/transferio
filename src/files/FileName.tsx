import { memo } from 'react'
import { FileText } from 'lucide-react'
import { MiB, type FileInfo } from './protocol'

export const sizeLabel = (bytes: number) => {
  if (bytes < 1024) return bytes + (bytes === 1 ? ' byte' : ' bytes')
  const unit = bytes < MiB ? 1024 : MiB
  return Math.ceil((bytes * 10) / unit) / 10 + (unit === MiB ? ' MiB' : ' KiB')
}

export const FileName = memo(({ file }: { file: FileInfo }) => (
  <div className="file-name">
    <FileText aria-hidden="true" />
    <bdi>{file.name}</bdi>
    <span>{sizeLabel(file.size)}</span>
  </div>
))
