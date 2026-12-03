import { Muxer, ArrayBufferTarget } from 'mp4-muxer'
import { GIFEncoder, applyPalette, quantize } from 'gifenc'

const AVC_CANDIDATES = ['avc1.640032', 'avc1.4d0032', 'avc1.42001f', 'avc1.42E01E']

export async function supportedAvcCodec(width: number, height: number, fps: number): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined') return null
  for (const codec of AVC_CANDIDATES) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 6_000_000,
        framerate: fps,
        avc: { format: 'avc' },
      })
      if (support.supported) return codec
    } catch {
      // Try the next profile.
    }
  }
  return null
}

/**
 * Frame-accurate H.264 MP4. Frames are encoded as they are drawn so a 6 s
 * loop does not keep every bitmap in memory. Timestamps start at 0 and the
 * last frame is the one before the pose repeats, so the file loops cleanly.
 */
export async function encodeMp4(
  width: number,
  height: number,
  fps: number,
  frameCount: number,
  draw: (index: number) => Promise<CanvasImageSource>,
): Promise<Blob> {
  const codec = await supportedAvcCodec(width, height, fps)
  if (!codec) throw new Error('mp4-unavailable')

  const target = new ArrayBufferTarget()
  const muxer = new Muxer({
    target,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'strict',
    video: { codec: 'avc', width, height, frameRate: fps },
  })

  let encoderError: Error | null = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      encoderError = error instanceof Error ? error : new Error('mp4-encode')
    },
  })
  encoder.configure({
    codec,
    width,
    height,
    bitrate: 6_000_000,
    framerate: fps,
    avc: { format: 'avc' },
    latencyMode: 'quality',
  })

  const frameDuration = Math.round(1_000_000 / fps)
  for (let index = 0; index < frameCount; index++) {
    const source = await draw(index)
    const frame = new VideoFrame(source, {
      timestamp: index * frameDuration,
      duration: frameDuration,
    })
    encoder.encode(frame, { keyFrame: index % fps === 0 })
    frame.close()
  }
  await encoder.flush()
  if (encoderError) throw encoderError
  encoder.close()
  muxer.finalize()
  return new Blob([target.buffer], { type: 'video/mp4' })
}

/** Small looping GIF. One palette from the first frame keeps the file cheap. */
export async function encodeGif(
  width: number,
  height: number,
  fps: number,
  frameCount: number,
  draw: (index: number) => Promise<CanvasImageSource>,
): Promise<Blob> {
  const scratch = document.createElement('canvas')
  scratch.width = width
  scratch.height = height
  const ctx = scratch.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('gif-unavailable')

  const gif = GIFEncoder()
  const delay = Math.round(1000 / fps)
  let palette: number[][] | null = null

  for (let index = 0; index < frameCount; index++) {
    const source = await draw(index)
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(source, 0, 0, width, height)
    const { data } = ctx.getImageData(0, 0, width, height)
    palette ??= quantize(data, 256)
    gif.writeFrame(applyPalette(data, palette), width, height, {
      palette,
      delay,
      repeat: 0,
      dispose: 1,
    })
  }
  gif.finish()
  const bytes = gif.bytes()
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy], { type: 'image/gif' })
}
