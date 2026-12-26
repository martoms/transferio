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
export function readQR(data: Uint8ClampedArray, width: number, height: number): string | null {
  const pixels = width * height
  if (width <= 0 || height <= 0 || pixels > 1280 * 1280 || data.length !== pixels * 4) return null
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' })
  if (result) return result.data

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
