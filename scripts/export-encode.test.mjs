import test from 'node:test'
import assert from 'node:assert/strict'
import {
  canvasExceedsLimits,
  downscaleRgba,
  encodeCanvasToBlob,
  exportFailedMessage,
  ExportEncodeError,
} from '../src/lib/exportEncode.ts'
import { coarseExportReason } from '../src/lib/analytics.ts'
import { MAX_CANVAS_AREA, MAX_CANVAS_EDGE } from '../src/lib/canvasLimits.js'

function rgba(width, height, fill = [12, 34, 56, 255]) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill[0]
    data[i + 1] = fill[1]
    data[i + 2] = fill[2]
    data[i + 3] = fill[3]
  }
  return { data, width, height }
}

function mockCanvas({ width, height, blobs = [], dataUrl = 'data:,' }) {
  let calls = 0
  return {
    width,
    height,
    toBlob(cb) {
      const next = blobs[Math.min(calls, blobs.length - 1)]
      calls += 1
      cb(next ?? null)
    },
    toDataURL() {
      return dataUrl
    },
    calls: () => calls,
  }
}

const copy = {
  exportFailed: 'Export failed',
  exportFailedMemory: 'memory',
  exportFailedTooLarge: 'too large',
  exportFailedEncode: 'encode',
  exportFailedDecode: 'decode',
  exportFailedWorker: 'worker',
}

test('canvas limits flag empty and oversized bitmaps', () => {
  assert.equal(canvasExceedsLimits(0, 10), true)
  assert.equal(canvasExceedsLimits(8192, 5464), false)
  assert.equal(canvasExceedsLimits(MAX_CANVAS_EDGE, MAX_CANVAS_EDGE), false)
  assert.equal(canvasExceedsLimits(MAX_CANVAS_EDGE, MAX_CANVAS_EDGE + 1), true)
  assert.equal(canvasExceedsLimits(20000, 20000), true)
  assert.ok(MAX_CANVAS_AREA >= 8192 * 8192)
})

test('downscaleRgba keeps a matching size and averages a 2x2 into 1x1', () => {
  const src = rgba(2, 2, [10, 20, 30, 255])
  assert.equal(downscaleRgba(src, 2, 2), src)
  const out = downscaleRgba(src, 1, 1)
  assert.equal(out.width, 1)
  assert.equal(out.height, 1)
  assert.deepEqual([...out.data], [10, 20, 30, 255])
})

test('encode retries toBlob after a null result', async () => {
  const blob = new Blob([Uint8Array.of(1, 2, 3)], { type: 'image/jpeg' })
  const canvas = mockCanvas({ width: 8, height: 8, blobs: [null, blob] })
  const out = await encodeCanvasToBlob(canvas, 'image/jpeg', 0.92)
  assert.equal(out, blob)
  assert.equal(canvas.calls(), 2)
})

test('encode falls back to toDataURL when toBlob stays null', async () => {
  const jpeg = Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==',
    'base64',
  )
  const canvas = mockCanvas({
    width: 1,
    height: 1,
    blobs: [null, null],
    dataUrl: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
  })
  const out = await encodeCanvasToBlob(canvas, 'image/jpeg', 0.92)
  assert.equal(out.type, 'image/jpeg')
  assert.ok(out.size > 0)
})

test('encode classifies a persistent null blob and an oversized canvas', async () => {
  await assert.rejects(
    () => encodeCanvasToBlob(mockCanvas({ width: 8, height: 8, blobs: [null, null] }), 'image/jpeg', 0.9),
    (error) => error instanceof ExportEncodeError && error.reason === 'to_blob_null',
  )
  await assert.rejects(
    () => encodeCanvasToBlob(mockCanvas({ width: 20000, height: 20000, blobs: [new Blob(['x'])] }), 'image/jpeg', 0.9),
    (error) => error instanceof ExportEncodeError && error.reason === 'canvas_too_large',
  )
  await assert.rejects(
    () => encodeCanvasToBlob(mockCanvas({ width: 0, height: 8, blobs: [new Blob(['x'])] }), 'image/jpeg', 0.9),
    (error) => error instanceof ExportEncodeError && error.reason === 'to_blob_null',
  )
  assert.equal(coarseExportReason(new ExportEncodeError('canvas_too_large', 'Canvas too large to encode image/jpeg')), 'canvas_too_large')
})

test('user-facing export messages stay coarse and specific', () => {
  assert.equal(exportFailedMessage('out_of_memory', copy), 'memory')
  assert.equal(exportFailedMessage('canvas_too_large', copy), 'too large')
  assert.equal(exportFailedMessage('to_blob_null', copy), 'encode')
  assert.equal(exportFailedMessage('encode', copy), 'encode')
  assert.equal(exportFailedMessage('decode_error', copy), 'decode')
  assert.equal(exportFailedMessage('worker_error', copy), 'worker')
  assert.equal(exportFailedMessage('unknown', copy), 'Export failed')
})
