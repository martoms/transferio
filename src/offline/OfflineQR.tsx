import { useLayoutEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'

// Dense offline SDPs are larger than online invitation URLs. Keep every
// module the same number of physical pixels: fractional module edges are
// particularly difficult to sample when a small display is scanned.
export function OfflineQR({ value }: { value: string }) {
  const container = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const [size, resize] = useState(280)
  useLayoutEffect(() => {
    const box = container.current
    const mark = svg.current
    if (!box || !mark) return
    const fit = () => {
      const modules = mark.viewBox.baseVal.width
      const width = box.clientWidth
      const ratio = window.devicePixelRatio || 1
      if (!modules || !width) return
      const pixelsPerModule = Math.floor((width * ratio) / modules)
      resize(pixelsPerModule > 0 ? (pixelsPerModule * modules) / ratio : width)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [value])
  return (
    <div ref={container} style={{ width: '100%', minWidth: 0 }}>
      <QRCodeSVG
        ref={svg}
        aria-label="Offline exchange QR"
        role="img"
        value={value}
        level="M"
        boostLevel={false}
        size={size}
        bgColor="#ffffff"
        fgColor="#000000"
        marginSize={4}
        style={{ display: 'block', margin: 'auto', maxWidth: '100%', height: 'auto' }}
      />
    </div>
  )
}
