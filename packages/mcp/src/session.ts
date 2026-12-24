import { readdir, stat } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import {
  EDIT_SLIDERS,
  cloneEdits,
  mergeEdits,
  type EditParams,
} from '../../../src/types/edits.ts'
import { decodeImageFile, type DecodedImage } from './decode.ts'
import { defaultEdits } from './engine.ts'
import { isSupportedImagePath, kindFromPath, unsupportedReason } from './formats.ts'

const HISTORY_LIMIT = 40

export type PhotoSession = {
  id: string
  path: string
  name: string
  decoded: DecodedImage
  edits: EditParams
  history: EditParams[]
}

export class SessionStore {
  readonly photos = new Map<string, PhotoSession>()
  activeId: string | null = null
  privacySent = false
  private nextId = 1

  list(): PhotoSession[] {
    return [...this.photos.values()]
  }

  get(idOrPath?: string): PhotoSession {
    if (idOrPath) {
      const byId = this.photos.get(idOrPath)
      if (byId) return byId
      const resolved = resolve(idOrPath)
      for (const photo of this.photos.values()) {
        if (photo.path === resolved || photo.path === idOrPath) return photo
      }
      throw new Error(`No open image matches "${idOrPath}". Call open_image first.`)
    }
    if (!this.activeId) throw new Error('No image is open. Call open_image first.')
    const active = this.photos.get(this.activeId)
    if (!active) throw new Error('No image is open. Call open_image first.')
    return active
  }

  pushHistory(photo: PhotoSession): void {
    photo.history.push(cloneEdits(photo.edits))
    if (photo.history.length > HISTORY_LIMIT) photo.history.shift()
  }

  undo(photo: PhotoSession): EditParams {
    const previous = photo.history.pop()
    if (!previous) throw new Error(`Nothing to undo for ${photo.name}`)
    photo.edits = previous
    return photo.edits
  }

  async openPath(input: string): Promise<{ opened: PhotoSession[]; skipped: string[] }> {
    const path = resolve(input)
    const info = await stat(path).catch(() => null)
    if (!info) throw new Error(`Path not found: ${input}`)

    if (info.isDirectory()) {
      const names = (await readdir(path)).sort()
      const opened: PhotoSession[] = []
      const skipped: string[] = []
      for (const name of names) {
        const child = join(path, name)
        const childStat = await stat(child).catch(() => null)
        if (!childStat?.isFile()) continue
        const kind = kindFromPath(child)
        if (kind === 'raw' || kind === 'heic') {
          skipped.push(unsupportedReason(child)!)
          continue
        }
        if (!isSupportedImagePath(child)) continue
        opened.push(await this.openFile(child))
      }
      if (opened.length === 0) {
        throw new Error(
          skipped[0] ?? `No JPEG, PNG or WebP images found in ${path}`,
        )
      }
      return { opened, skipped }
    }

    return { opened: [await this.openFile(path)], skipped: [] }
  }

  private async openFile(path: string): Promise<PhotoSession> {
    for (const existing of this.photos.values()) {
      if (existing.path === path) {
        this.activeId = existing.id
        return existing
      }
    }
    const decoded = await decodeImageFile(path)
    const photo: PhotoSession = {
      id: `img_${this.nextId++}`,
      path,
      name: basename(path),
      decoded,
      edits: defaultEdits(),
      history: [],
    }
    this.photos.set(photo.id, photo)
    this.activeId = photo.id
    return photo
  }
}

export function applyAdjustmentPatch(current: EditParams, patch: Record<string, unknown>): EditParams {
  const nextPatch: Partial<EditParams> = {}
  for (const slider of EDIT_SLIDERS) {
    const value = patch[slider.key]
    if (typeof value === 'number' && Number.isFinite(value)) {
      nextPatch[slider.key] = Math.min(slider.max, Math.max(slider.min, value))
    }
  }
  if (typeof patch.rotate === 'number') {
    const stepped = Math.round(patch.rotate / 90) * 90
    const wrapped = ((stepped % 360) + 360) % 360
    nextPatch.rotate = wrapped === 90 || wrapped === 180 || wrapped === 270 ? wrapped : 0
  }
  return mergeEdits(current, nextPatch)
}

export function summarizeEdits(edits: EditParams): Record<string, number> {
  const out: Record<string, number> = {}
  for (const slider of EDIT_SLIDERS) out[slider.key] = edits[slider.key]
  out.rotate = edits.rotate
  return out
}
