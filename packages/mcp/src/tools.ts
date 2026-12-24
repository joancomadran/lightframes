import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, extname } from 'node:path'
import type { ExportFormat } from '../../../src/types/edits.ts'
import { readExifWithoutGps } from './exif.ts'
import {
  EXPORT_MAX_EDGE,
  PREVIEW_EDGE,
  STATS_EDGE,
  autoEditParams,
  developPhoto,
  encodeImage,
  statsFromDeveloped,
} from './engine.ts'
import { applyPresetToEdits, listBuiltInPresets, loadPreset } from './presets.ts'
import { PRIVACY_WARNING, previewsDisabled } from './privacy.ts'
import { applyAdjustmentPatch, SessionStore, summarizeEdits, type PhotoSession } from './session.ts'

export type ToolText = { type: 'text'; text: string }
export type ToolImage = { type: 'image'; data: string; mimeType: string }
export type ToolResult = {
  content: Array<ToolText | ToolImage>
  isError?: boolean
}

function textResult(payload: unknown, extra?: string): ToolResult {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2)
  return { content: [{ type: 'text', text: extra ? `${extra}\n\n${body}` : body }] }
}

function errorResult(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : String(error)
  return { content: [{ type: 'text', text: message }], isError: true }
}

function photoSummary(photo: PhotoSession) {
  return {
    id: photo.id,
    name: photo.name,
    path: photo.path,
    width: photo.decoded.width,
    height: photo.decoded.height,
    edits: summarizeEdits(photo.edits),
    undoDepth: photo.history.length,
  }
}

export class LightframesTools {
  readonly store: SessionStore

  constructor(store = new SessionStore()) {
    this.store = store
  }

  wrap(result: ToolResult): ToolResult {
    if (this.store.privacySent) return result
    this.store.privacySent = true
    return {
      ...result,
      content: [{ type: 'text', text: PRIVACY_WARNING }, ...result.content],
    }
  }

  async run(fn: () => Promise<ToolResult> | ToolResult): Promise<ToolResult> {
    try {
      return this.wrap(await fn())
    } catch (error) {
      return this.wrap(errorResult(error))
    }
  }

  openImage(path: string) {
    return this.run(async () => {
      const { opened, skipped } = await this.store.openPath(path)
      return textResult({
        active: this.store.activeId,
        opened: opened.map(photoSummary),
        skipped,
      })
    })
  }

  getStats(image?: string) {
    return this.run(() => {
      const photo = this.store.get(image)
      const developed = developPhoto(photo.decoded.canvas, photo.edits, STATS_EDGE)
      return textResult({
        ...photoSummary(photo),
        statsEdge: STATS_EDGE,
        ...statsFromDeveloped(developed),
        exif: readExifWithoutGps(photo.decoded.bytes),
      })
    })
  }

  preview(image?: string) {
    return this.run(async () => {
      if (previewsDisabled()) {
        throw new Error(
          'Preview is disabled because LIGHTFRAMES_MCP_NO_PREVIEW is set. Use get_stats instead. Originals stay on this computer.',
        )
      }
      const photo = this.store.get(image)
      const developed = developPhoto(photo.decoded.canvas, photo.edits, PREVIEW_EDGE)
      const jpeg = await encodeImage(developed, 'jpeg', 82)
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                ...photoSummary(photo),
                preview: { width: developed.width, height: developed.height, mimeType: 'image/jpeg' },
                privacy: 'This preview is sent to the AI client and may leave this computer.',
              },
              null,
              2,
            ),
          },
          { type: 'image', data: jpeg.toString('base64'), mimeType: 'image/jpeg' },
        ],
      }
    })
  }

  autoEdit(image?: string) {
    return this.run(() => {
      const photo = this.store.get(image)
      this.store.pushHistory(photo)
      photo.edits = autoEditParams(photo.decoded.canvas, photo.edits)
      return textResult(photoSummary(photo))
    })
  }

  applyAdjustments(args: Record<string, unknown>) {
    return this.run(() => {
      const photo = this.store.get(typeof args.image === 'string' ? args.image : undefined)
      this.store.pushHistory(photo)
      photo.edits = applyAdjustmentPatch(photo.edits, args)
      return textResult(photoSummary(photo))
    })
  }

  applyPreset(args: { image?: string; id?: string; path?: string; intensity?: number; reset?: boolean }) {
    return this.run(async () => {
      const photo = this.store.get(args.image)
      const preset = await loadPreset({ id: args.id, path: args.path })
      this.store.pushHistory(photo)
      photo.edits = applyPresetToEdits(photo.edits, preset, args.intensity ?? 100, args.reset === true)
      return textResult({
        ...photoSummary(photo),
        preset: { id: preset.id, name: preset.name, stacked: args.reset !== true },
      })
    })
  }

  listPresets() {
    return this.run(() =>
      textResult({
        presets: listBuiltInPresets(),
        files: 'Pass path to apply_preset for a user .xmp or .cube file.',
      }),
    )
  }

  undo(image?: string) {
    return this.run(() => {
      const photo = this.store.get(image)
      this.store.undo(photo)
      return textResult(photoSummary(photo))
    })
  }

  batchApply(args: {
    images?: string[]
    adjustments?: Record<string, unknown>
    preset?: { id?: string; path?: string; intensity?: number; reset?: boolean }
    auto_edit?: boolean
  }) {
    return this.run(async () => {
      const targets =
        args.images && args.images.length > 0
          ? await Promise.all(
              args.images.map(async (item) => {
                try {
                  return this.store.get(item)
                } catch {
                  const opened = await this.store.openPath(item)
                  return opened.opened[0]!
                }
              }),
            )
          : this.store.list()
      if (targets.length === 0) throw new Error('No images to edit. Call open_image or pass images.')

      const preset = args.preset ? await loadPreset(args.preset) : null
      const results = []
      for (const photo of targets) {
        this.store.pushHistory(photo)
        if (args.auto_edit) photo.edits = autoEditParams(photo.decoded.canvas, photo.edits)
        if (args.adjustments) photo.edits = applyAdjustmentPatch(photo.edits, args.adjustments)
        if (preset) {
          photo.edits = applyPresetToEdits(
            photo.edits,
            preset,
            args.preset?.intensity ?? 100,
            args.preset?.reset === true,
          )
        }
        results.push(photoSummary(photo))
      }
      return textResult({ count: results.length, images: results })
    })
  }

  exportImage(args: { image?: string; path: string; format?: ExportFormat; quality?: number }) {
    return this.run(async () => {
      const photo = this.store.get(args.image)
      const format = args.format ?? formatFromPath(args.path) ?? 'jpeg'
      const developed = developPhoto(
        photo.decoded.canvas,
        photo.edits,
        Math.min(EXPORT_MAX_EDGE, Math.max(photo.decoded.width, photo.decoded.height)),
      )
      const encoded = await encodeImage(developed, format, args.quality ?? 92)
      await mkdir(dirname(args.path), { recursive: true })
      await writeFile(args.path, encoded)
      return textResult({
        ...photoSummary(photo),
        exported: {
          path: args.path,
          format,
          width: developed.width,
          height: developed.height,
          bytes: encoded.length,
        },
      })
    })
  }
}

function formatFromPath(path: string): ExportFormat | null {
  const ext = extname(path).toLowerCase()
  if (ext === '.png') return 'png'
  if (ext === '.webp') return 'webp'
  if (ext === '.jpg' || ext === '.jpeg') return 'jpeg'
  return null
}
