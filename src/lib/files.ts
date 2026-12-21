import { isAppleTouchDevice } from './canvasLimits.js'
import { fileExtension, trackPhotoLoadFailed } from './analytics'
import { RAW_EXTENSIONS } from './rawDecode'

const STANDARD_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'] as const

const IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
  'image/x-sony-arw',
  'image/arw',
  'image/x-canon-cr2',
  'image/x-canon-cr3',
  'image/x-nikon-nef',
  'image/x-adobe-dng',
  'image/x-fuji-raf',
  'image/x-olympus-orf',
  'image/x-panasonic-rw2',
])

const IMAGE_EXTENSIONS = [...STANDARD_EXTENSIONS, ...RAW_EXTENSIONS] as const

const RAW_ACCEPT = RAW_EXTENSIONS.flatMap((ext) => [ext, ext.toUpperCase()])
const STANDARD_ACCEPT = STANDARD_EXTENSIONS.flatMap((ext) => [ext, ext.toUpperCase()])

/** `accept` for the hidden file input. Extensions and MIME types, both cases. */
export function imageInputAccept(): string {
  return [
    ...STANDARD_ACCEPT,
    ...RAW_ACCEPT,
    '.xmp',
    '.XMP',
    '.cube',
    '.CUBE',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'image/heic-sequence',
    'image/heif-sequence',
  ].join(',')
}

/** Types passed to `showOpenFilePicker`. */
export function imagePickerAccept(): Record<string, string[]> {
  return {
    'image/jpeg': ['.jpg', '.jpeg', '.JPG', '.JPEG'],
    'image/png': ['.png', '.PNG'],
    'image/webp': ['.webp', '.WEBP'],
    'image/heic': ['.heic', '.HEIC'],
    'image/heif': ['.heif', '.HEIF'],
    'application/octet-stream': [...RAW_ACCEPT, '.xmp', '.XMP', '.cube', '.CUBE'],
    'image/x-sony-arw': ['.arw', '.ARW'],
    'image/x-adobe-dng': ['.dng', '.DNG'],
  }
}

export function isSupportedImage(file: File): boolean {
  const name = file.name.toLowerCase()
  if (IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext))) return true
  if (file.type && IMAGE_TYPES.has(file.type.toLowerCase())) return true
  return false
}

/**
 * Sidecars next to a successful import are not failures. When nothing opened,
 * record each distinct extension once.
 */
function trackUnsupportedSelection(opened: number, rejectedNames: string[]): void {
  if (opened > 0 || rejectedNames.length === 0) return
  const seen = new Set<string>()
  for (const name of rejectedNames) {
    const ext = fileExtension(name)
    if (seen.has(ext)) continue
    seen.add(ext)
    trackPhotoLoadFailed(name, 'unsupported')
  }
}

export type OpenImagesResult = {
  files: File[]
  /** .xmp sidecars dropped with the photos. They are presets, not images. */
  presetFiles: File[]
  /** User chose files or a folder but none were supported images (not a cancel). */
  unsupportedOnly: boolean
}

export function isXmpPresetFile(file: { name: string }): boolean {
  return /\.xmp$/i.test(file.name)
}

export function isCubeLutFile(file: { name: string }): boolean {
  return /\.cube$/i.test(file.name)
}

/** Lightroom presets and 3D LUTs dropped on the photo target. Not photos. */
export function isPresetImportFile(file: { name: string }): boolean {
  return isXmpPresetFile(file) || isCubeLutFile(file)
}

/** Split a drop or picker selection into images, XMP/CUBE looks, and everything else. */
export function splitImageSelection(all: File[]): { files: File[]; presetFiles: File[]; rejected: string[] } {
  const files: File[] = []
  const presetFiles: File[] = []
  const rejected: string[] = []
  for (const file of all) {
    if (isPresetImportFile(file)) presetFiles.push(file)
    else if (isSupportedImage(file)) files.push(file)
    else rejected.push(file.name)
  }
  return { files, presetFiles, rejected }
}

function emptyOpen(): OpenImagesResult {
  return { files: [], presetFiles: [], unsupportedOnly: false }
}

/** Classify a drop or picker list. `.xmp` and `.cube` count as opened, so they do not emit `photo_load_failed`. */
export function classifyImageDrop(all: File[], sort = false): OpenImagesResult {
  const { files, presetFiles, rejected } = splitImageSelection(all)
  if (sort) files.sort((a, b) => a.name.localeCompare(b.name))
  trackUnsupportedSelection(files.length + presetFiles.length, rejected)
  return {
    files,
    presetFiles,
    unsupportedOnly: files.length === 0 && presetFiles.length === 0 && rejected.length > 0,
  }
}

type OpenFilePickerWindow = Window & {
  showOpenFilePicker?: (options?: {
    multiple?: boolean
    types?: Array<{
      description?: string
      accept: Record<string, string[]>
    }>
  }) => Promise<Array<{ getFile: () => Promise<File> }>>
  showDirectoryPicker?: () => Promise<{
    values: () => AsyncIterableIterator<{
      kind: string
      getFile: () => Promise<File>
    }>
  }>
}

/** `description` names the file type in the system picker ("Images"); callers pass it in the editor's language. */
async function pickWithOpenFilePicker(description = 'Images'): Promise<OpenImagesResult | null> {
  const w = window as OpenFilePickerWindow
  if (typeof w.showOpenFilePicker !== 'function') return null

  try {
    const handles = await w.showOpenFilePicker({
      multiple: true,
      types: [
        {
          description,
          accept: imagePickerAccept(),
        },
      ],
    })
    const all: File[] = []
    for (const handle of handles) all.push(await handle.getFile())
    return classifyImageDrop(all)
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return emptyOpen()
    return null
  }
}

function pickFromHiddenInput(): Promise<OpenImagesResult> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = imageInputAccept()
    input.multiple = true

    let settled = false
    const finish = (result: OpenImagesResult) => {
      if (settled) return
      settled = true
      resolve(result)
    }

    const readInput = (): OpenImagesResult => classifyImageDrop(Array.from(input.files ?? []))

    input.onchange = () => finish(readInput())
    window.addEventListener(
      'focus',
      () => {
        window.setTimeout(() => finish(readInput()), 400)
      },
      { once: true },
    )
    input.click()
  })
}

export async function pickImageFiles(description?: string): Promise<OpenImagesResult> {
  const fromPicker = await pickWithOpenFilePicker(description)
  if (fromPicker !== null) return fromPicker
  return pickFromHiddenInput()
}

async function pickImageFolder(): Promise<OpenImagesResult | null> {
  const w = window as OpenFilePickerWindow
  if (typeof w.showDirectoryPicker !== 'function') return null

  try {
    const handle = await w.showDirectoryPicker()
    const all: File[] = []
    for await (const entry of handle.values()) {
      if (entry.kind !== 'file') continue
      all.push(await entry.getFile())
    }
    return classifyImageDrop(all, true)
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return emptyOpen()
    return null
  }
}

/**
 * Open images via multi-file picker (RAW-friendly).
 * Hold Alt/Option while clicking to open a folder instead.
 */
export async function openImages(opts?: { folder?: boolean; description?: string }): Promise<OpenImagesResult> {
  if (opts?.folder) {
    const folderFiles = await pickImageFolder()
    if (folderFiles !== null) return folderFiles
  }
  return pickImageFiles(opts?.description)
}

/** True when a drag carries files from the desktop (not text, links or a filmstrip photo). */
export function dragHasFiles(dataTransfer: DataTransfer | null): boolean {
  return Boolean(dataTransfer && Array.from(dataTransfer.types).includes('Files'))
}

function readDirectoryBatch(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject))
}

export type NamedEntry = { name: string; fullPath?: string }

/**
 * Chrome repeats a directory batch when `readEntries` is not drained before other
 * awaits. A batch whose entries were all seen already means the reader is stuck.
 */
export function absorbDirectoryBatch<T extends NamedEntry>(
  seen: Set<string>,
  batch: T[],
): { fresh: T[]; repeated: boolean } {
  const fresh: T[] = []
  for (const entry of batch) {
    const id = entry.fullPath || entry.name
    if (seen.has(id)) continue
    seen.add(id)
    fresh.push(entry)
  }
  return { fresh, repeated: batch.length > 0 && fresh.length === 0 }
}

/** Read until the batch is empty, or until the reader starts repeating entries. */
export async function readDirectoryEntries<T extends NamedEntry>(
  readBatch: () => Promise<T[]>,
): Promise<T[]> {
  const seen = new Set<string>()
  const entries: T[] = []
  for (let guard = 0; guard < 10000; guard++) {
    const batch = await readBatch()
    if (batch.length === 0) return entries
    const { fresh, repeated } = absorbDirectoryBatch(seen, batch)
    entries.push(...fresh)
    if (repeated) return entries
  }
  return entries
}

function entryFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject))
}

/** Every file under `entry`, subfolders included. Hidden files and folders (".DS_Store", ".git") are skipped. */
async function collectEntry(entry: FileSystemEntry, into: File[]): Promise<void> {
  if (entry.name.startsWith('.')) return
  if (entry.isFile) {
    into.push(await entryFile(entry as FileSystemFileEntry))
    return
  }
  if (!entry.isDirectory) return
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  // Drain the directory before reading file bytes. Awaiting between readEntries
  // calls makes Chrome hand the same batch back forever.
  const children = await readDirectoryEntries(() => readDirectoryBatch(reader))
  for (const child of children) await collectEntry(child, into)
}

/**
 * The images in a drop: loose files, and whatever is inside dropped folders.
 * Call it from the drop handler itself: the browser empties the DataTransfer
 * once the event returns, so the entries are taken before the first await.
 */
export function filesFromDrop(dataTransfer: DataTransfer): Promise<OpenImagesResult> {
  const entries = Array.from(dataTransfer.items)
    .filter((item) => item.kind === 'file')
    .map((item) => item.webkitGetAsEntry?.() ?? null)
  const loose = Array.from(dataTransfer.files)

  return (async () => {
    let all: File[]
    if (entries.length > 0 && entries.every((entry) => entry !== null)) {
      all = []
      for (const entry of entries) {
        try {
          await collectEntry(entry!, all)
        } catch {
          // An unreadable folder must not drop the files that were read.
        }
      }
    } else {
      all = loose
    }
    return classifyImageDrop(all, entries.some((entry) => entry?.isDirectory))
  })()
}

/** Demo photos served from /public/samples, developed flat from the author's own RAWs. */
export const SAMPLE_PHOTOS = ['pagoda.jpg', 'twelve-apostles.jpg', 'opera-night.jpg'] as const

export type SamplePhoto = (typeof SAMPLE_PHOTOS)[number]

export function isSamplePhoto(name: string): name is SamplePhoto {
  return (SAMPLE_PHOTOS as readonly string[]).includes(name)
}

async function fetchSampleFile(name: SamplePhoto): Promise<File> {
  const res = await fetch(`/samples/${name}`)
  if (!res.ok) throw new Error('Could not load sample photos')
  return new File([await res.blob()], name, { type: 'image/jpeg' })
}

export async function fetchSampleImage(name: SamplePhoto): Promise<File> {
  return fetchSampleFile(name)
}

export async function fetchSampleImages(): Promise<File[]> {
  return Promise.all(SAMPLE_PHOTOS.map((name) => fetchSampleFile(name)))
}

/** True when this browser can hand image or zip files to the system share sheet. */
export function canShareFiles(files: File[]): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files })
  } catch {
    return false
  }
}

/**
 * Phones need a second tap to open the share sheet after an async export.
 * Desktop, and any browser that cannot share files, keeps the direct download.
 */
export function prefersExportHandoff(): boolean {
  // iPhone and iPad always: an iPad with a trackpad reports a fine pointer, and a
  // download from the home screen app fails there, so the share sheet is the way out.
  if (isAppleTouchDevice()) return true
  try {
    if (typeof matchMedia !== 'function') return false
    return matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 767px)').matches
  } catch {
    return false
  }
}

/**
 * True in the iPhone or iPad home screen app, where a file download is refused
 * ("this browser does not support it"). Save goes through the share sheet there.
 */
export function downloadsBlocked(): boolean {
  if (!isAppleTouchDevice()) return false
  try {
    if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true
    return typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches
  } catch {
    return false
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.append(a)
  a.click()
  // iOS Safari drops the file if the object URL is revoked in the same turn as the click.
  const release = () => {
    a.remove()
    URL.revokeObjectURL(url)
  }
  if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') window.setTimeout(release, 1500)
  else release()
}

/** Long side of filmstrip thumbnails: sharp at 2× on the strip, a fraction of the photo's memory. */
const THUMB_EDGE = 360

/**
 * A small JPEG thumbnail of an image blob. Showing the full photo in the
 * filmstrip would make the browser keep every one decoded at full size —
 * gigabytes with a few dozen camera files. Null when the browser can't decode it.
 */
export async function makeThumbnail(blob: Blob): Promise<Blob | null> {
  try {
    const probe = await createImageBitmap(blob, { resizeWidth: 64, resizeQuality: 'low' })
    // Fit the long side: a portrait photo gets its height, not its width, set to THUMB_EDGE.
    const portrait = probe.height > probe.width
    probe.close()
    const bitmap = await createImageBitmap(
      blob,
      portrait ? { resizeHeight: THUMB_EDGE, resizeQuality: 'medium' } : { resizeWidth: THUMB_EDGE, resizeQuality: 'medium' },
    )
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
    bitmap.close()
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
  } catch {
    return null
  }
}
