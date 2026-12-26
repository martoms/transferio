import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ScanLine } from 'lucide-react'
import { Button } from './Button'
import { begin } from '../pairing/session'
import { parseScanLink } from '../pairing/scan-link'

// Lifetime is tied to the open dialog, not the invitation countdown. Never store or transmit frames.
const acceptWebInvitation = (raw: string) => {
  const entry = parseScanLink(raw, window.location.origin)
  if (!entry) return false
  void begin(entry)
  return true
}
export const ScanInvitation = () => <ScanCamera onScan={acceptWebInvitation} />
type CameraOptions = {
  onScan: (raw: string) => boolean
  manualInputId?: string
  invalidHint?: string
  scanHint?: string
  dense?: boolean
}
export const ScanCamera = ({
  onScan,
  manualInputId = 'join',
  invalidHint = 'That is not a Transferio invitation for this site. Scan the QR on the other device or enter its code.',
  scanHint = 'Point the camera at the Transferio QR on the other device.',
  dense = false,
}: CameraOptions) => {
  const accept = useRef(onScan)
  useEffect(() => {
    accept.current = onScan
  }, [onScan])
  const [open, setOpen] = useState(false)
  const [attempt, retry] = useState(0)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const manual = useRef(false)
  useEffect(() => {
    if (!open) return
    let closed = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = () => {
      closed = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
      if (video.current && video.current.srcObject === stream) video.current.srcObject = null
    }
    const hide = () => {
      if (document.visibilityState === 'hidden') {
        stop()
        setOpen(false)
      }
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', stop)
    const run = async () => {
      setFailed(false)
      setMessage('Allow camera access to scan the QR on your other device.')
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error('CameraUnavailable')
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: dense ? 1280 : 960 },
            height: { ideal: dense ? 960 : 720 },
          },
        })
        if (closed || !video.current) {
          stop()
          return
        }
        const el = video.current
        el.srcObject = stream
        await el.play()
        const { readQR } = await import('./read-qr')
        if (closed) return
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) throw new Error('CameraUnavailable')
        setMessage(scanHint)
        let attemptScale = 0
        const read = () => {
          if (closed) return
          try {
            if (el.readyState >= 2 && el.videoWidth && el.videoHeight) {
              // Preserve details in dense codes, alternating sampling scales on successive frames.
              const limit = dense ? [960, 640, 1280][attemptScale++ % 3] : 640
              const scale = Math.min(1, limit / Math.max(el.videoWidth, el.videoHeight))
              canvas.width = Math.max(1, Math.round(el.videoWidth * scale))
              canvas.height = Math.max(1, Math.round(el.videoHeight * scale))
              context.drawImage(el, 0, 0, canvas.width, canvas.height)
              const frame = context.getImageData(0, 0, canvas.width, canvas.height)
              const result = readQR(frame.data, frame.width, frame.height, dense)
              if (result) {
                if (accept.current(result)) {
                  stop()
                  setOpen(false)
                  return
                }
                setMessage(invalidHint)
              }
            }
            timer = setTimeout(read, dense ? 280 : 180)
          } catch {
            stop()
            setFailed(true)
            setMessage('Cannot read the camera. Try again or enter the pairing code.')
          }
        }
        read()
      } catch (error) {
        if (closed) return
        stop()
        setFailed(true)
        setMessage(
          error instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(error.name)
            ? 'Camera access is off. Allow it in browser settings, or enter the pairing code.'
            : 'The camera is unavailable. Try again or enter the pairing code.'
        )
      }
    }
    void run()
    return () => {
      stop()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', stop)
    }
  }, [open, attempt, invalidHint, scanHint, dense])
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button className="scan-launch">
          <ScanLine aria-hidden="true" />
          Scan QR
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content
          className="sheet qr-sheet"
          onCloseAutoFocus={(e) => {
            if (!manual.current) return
            e.preventDefault()
            manual.current = false
            document.getElementById(manualInputId)?.focus()
          }}
        >
          <Dialog.Title>Scan a Transferio QR</Dialog.Title>
          <Dialog.Description>
            Show the invitation on the other device. Camera images stay on this device.
          </Dialog.Description>
          <video
            ref={video}
            muted
            playsInline
            autoPlay
            aria-label="QR camera preview"
            hidden={failed}
          />
          <p role="status">{message}</p>
          <div className="qr-controls">
            {failed && (
              <Button variant="outline" onClick={() => retry((n) => n + 1)}>
                Try camera again
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => {
                manual.current = true
                setOpen(false)
              }}
            >
              Enter code instead
            </Button>
            <Dialog.Close asChild>
              <Button variant="quiet">Cancel</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
