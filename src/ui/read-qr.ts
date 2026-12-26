import jsQR from 'jsqr'
import {
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  QRCodeReader,
  RGBLuminanceSource,
} from '@zxing/library'

// A dense data-channel description can defeat one QR locator even in a clean
// raster. Try two standards-based readers; never infer or repair payload text.
// Camera frames remain in local memory and the pairing parser validates every
// returned string. The component loads this module only after opening a camera.
function decodeImage(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  dense: boolean
): string | null {
  const pixels = width * height
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' })
  if (result) return result.data
  if (!dense) return null

  const luminance = new Uint8ClampedArray(pixels)
  for (let i = 0, j = 0; i < pixels; i++, j += 4)
    luminance[i] = (data[j] + 2 * data[j + 1] + data[j + 2]) / 4
  const reader = new QRCodeReader()
  try {
    return reader
      .decode(
        new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(luminance, width, height))),
        new Map([[DecodeHintType.TRY_HARDER, true]])
      )
      .getText()
  } catch {
    return null
  } finally {
    reader.reset()
  }
}

// Normalize only an unrotated, high-contrast QR with a quiet border and all
// three measured finder patterns. This fixes uneven scaling of screen pixels;
// it never interprets data modules or synthesizes an invitation.
function alignGrid(data: Uint8ClampedArray, width: number, height: number) {
  const dark = (x: number, y: number) => {
    const i = (y * width + x) * 4
    return data[i] + data[i + 1] + data[i + 2] < 384
  }
  let x0 = width,
    x1 = -1,
    y0 = height,
    y1 = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (dark(x, y)) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
  if (x0 < 2 || y0 < 2 || x1 > width - 3 || y1 > height - 3) return null
  const spanX = x1 - x0 + 1,
    spanY = y1 - y0 + 1
  if (spanX < 21 || spanY < 21 || Math.abs(spanX / spanY - 1) > 0.03 || !dark(x0, y0)) return null
  let finder = 0
  while (x0 + finder <= x1 && dark(x0 + finder, y0)) finder++
  if (finder < 7 || finder >= spanX) return null
  // QR versions have 21 + 4k modules. The seven-module top finder
  // gives an independent estimate of measured size.
  const version = Math.round(((spanX * 7) / finder - 21) / 4)
  for (const v of [version, version - 1, version + 1]) {
    if (v < 0 || v > 39) continue
    const n = 21 + v * 4
    if (spanX / n < 1.5 || spanY / n < 1.5) continue
    const bit = (x: number, y: number) =>
      dark(x0 + Math.floor(((x + 0.5) * spanX) / n), y0 + Math.floor(((y + 0.5) * spanY) / n))
    const pattern = (left: number, top: number) => {
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 7; x++) {
          const expected =
            x === 0 || y === 0 || x === 6 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)
          if (bit(x + left, y + top) !== expected) return false
        }
      return true
    }
    if (!pattern(0, 0) || !pattern(n - 7, 0) || !pattern(0, n - 7)) continue
    const side = (n + 8) * 4
    const raster = new Uint8ClampedArray(side * side * 4).fill(255)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (!bit(x, y)) continue
        for (let b = 0; b < 4; b++)
          for (let a = 0; a < 4; a++) {
            const i = (((y + 4) * 4 + b) * side + (x + 4) * 4 + a) * 4
            raster[i] = raster[i + 1] = raster[i + 2] = 0
          }
      }
    const text = decodeImage(raster, side, side, true)
    if (text) return text
  }
  return null
}

export function readQR(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  dense = true
): string | null {
  const pixels = width * height
  if (width <= 0 || height <= 0 || pixels > 1280 * 1280 || data.length !== pixels * 4) return null
  const decoded = decodeImage(data, width, height, dense)
  if (decoded || !dense) return decoded
  const aligned = alignGrid(data, width, height)
  if (aligned) return aligned

  // A display viewed by a camera can land module boundaries between pixels.
  // Resampling at a nearby scale gives the locators independent sampling grids.
  // Bound both retries and allocated raster size; never manufacture QR content.
  for (const factor of [6 / 7, 10 / 7]) {
    const scale = Math.min(factor, 1280 / Math.max(width, height))
    const w = Math.max(1, Math.round(width * scale))
    const h = Math.max(1, Math.round(height * scale))
    if (w === width && h === height) continue
    const raster = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) {
      const row = Math.floor((y * height) / h) * width
      for (let x = 0; x < w; x++) {
        const from = (row + Math.floor((x * width) / w)) * 4
        const to = (y * w + x) * 4
        raster[to] = data[from]
        raster[to + 1] = data[from + 1]
        raster[to + 2] = data[from + 2]
        raster[to + 3] = data[from + 3]
      }
    }
    const result = decodeImage(raster, w, h, true)
    if (result) return result
  }
  return null
}
