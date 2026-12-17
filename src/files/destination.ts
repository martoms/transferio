export type Destination = {
  handle?: FileSystemFileHandle
  name: string
  read?: () => Promise<File>
  dispose?: () => void
  stream: Pick<FileSystemWritableFileStream, 'write' | 'abort' | 'close'>
}

type Picker = (options: {
  suggestedName: string
  startIn: 'downloads'
}) => Promise<FileSystemFileHandle>

const picker = (globalThis as unknown as Window & { showSaveFilePicker?: Picker })
  .showSaveFilePicker

export const chooseDestination =
  typeof picker === 'function'
    ? async (suggestedName: string): Promise<Destination> => {
        const handle = await picker.call(window, { suggestedName, startIn: 'downloads' })
        return {
          handle,
          name: handle.name,
          read: () => handle.getFile(),
          stream: await handle.createWritable(),
        }
      }
    : undefined

export const requestDownload = (blob: Blob, name: string) => {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
