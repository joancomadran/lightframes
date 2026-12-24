import { readFile } from 'node:fs/promises'
import { ImageData as NapiImageData } from '@napi-rs/canvas'
import sharp from 'sharp'
import { createRasterCanvas } from './polyfill.ts'
import { unsupportedReason } from './formats.ts'

export type DecodedImage = {
  path: string
  bytes: Uint8Array
  width: number
  height: number
  canvas: ReturnType<typeof createRasterCanvas>
}

export async function decodeImageFile(path: string): Promise<DecodedImage> {
  const bytes = new Uint8Array(await readFile(path))
  const blocked = unsupportedReason(path, bytes)
  if (blocked) throw new Error(blocked)

  const { data, info } = await sharp(bytes, { failOn: 'none' })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const canvas = createRasterCanvas(info.width, info.height)
  const ctx = canvas.getContext('2d')
  ctx.putImageData(new NapiImageData(new Uint8ClampedArray(data), info.width, info.height), 0, 0)

  return {
    path,
    bytes,
    width: info.width,
    height: info.height,
    canvas,
  }
}
