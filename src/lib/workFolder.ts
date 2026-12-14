import { normalizeEdits, type EditParams, type PhotoFlag } from '../types/edits'

/*
 * Work folder: on browsers with the File System Access API (Chrome, Edge on
 * desktop), a folder opened from disk stays linked. Edits, stars and flags are
 * written next to the photos in one small file, `lightframes.json`, so the
 * work survives the browser clearing its storage and opens again with the
 * folder. Exports can go straight into a subfolder. The originals are never
 * written to.
 */

export const SIDECAR_NAME = 'lightframes.json'
const SIDECAR_VERSION = 1

export type SidecarPhoto = {
  edits: EditParams
  rating: number
  flag: PhotoFlag | null
}

export type Sidecar = {
  app: 'lightframes'
  version: number
  updatedAt: string
  /** Keyed by file name inside the folder. */
  photos: Record<string, SidecarPhoto>
}

export type SidecarSource = { name: string; edits: EditParams; rating: number; flag: PhotoFlag | null }

/**
 * The sidecar for the photos open now. Entries for files of the folder that are
 * not open (removed from the strip, or not readable today) are kept as they were.
 */
export function buildSidecar(photos: SidecarSource[], previous: Sidecar | null, now = new Date()): Sidecar {
  const next: Record<string, SidecarPhoto> = { ...(previous?.photos ?? {}) }
  for (const photo of photos) {
    next[photo.name] = { edits: photo.edits, rating: photo.rating, flag: photo.flag }
  }
  return { app: 'lightframes', version: SIDECAR_VERSION, updatedAt: now.toISOString(), photos: next }
}

/** Read a sidecar's text. Anything unreadable gives null; each photo's edits go through normalizeEdits. */
export function parseSidecar(text: string): Sidecar | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (obj.app !== 'lightframes' || !obj.photos || typeof obj.photos !== 'object') return null
  const photos: Record<string, SidecarPhoto> = {}
  for (const [name, value] of Object.entries(obj.photos as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue
    const entry = value as Record<string, unknown>
    const edits = normalizeEdits(entry.edits)
    if (!edits) continue
    const rating = typeof entry.rating === 'number' && Number.isFinite(entry.rating) ? Math.min(5, Math.max(0, Math.round(entry.rating))) : 0
    const flag = entry.flag === 'pick' || entry.flag === 'reject' ? entry.flag : null
    photos[name] = { edits, rating, flag }
  }
  return {
    app: 'lightframes',
    version: typeof obj.version === 'number' ? obj.version : SIDECAR_VERSION,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
    photos,
  }
}

export function serializeSidecar(sidecar: Sidecar): string {
  return `${JSON.stringify(sidecar, null, 1)}\n`
}

/** `name`, or `name (2)`, `name (3)`… before the extension, whichever is not taken yet. */
export function uniqueName(name: string, taken: (candidate: string) => boolean): string {
  if (!taken(name)) return name
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  for (let i = 2; i < 10_000; i++) {
    const candidate = `${stem} (${i})${ext}`
    if (!taken(candidate)) return candidate
  }
  return `${stem}-${Date.now()}${ext}`
}

/* ---------- Browser side ---------- */

type PermissionMode = { mode: 'read' | 'readwrite' }

export type DirectoryHandle = {
  kind: 'directory'
  name: string
  values: () => AsyncIterableIterator<FileHandle | DirectoryHandle>
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<FileHandle>
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<DirectoryHandle>
  queryPermission?: (desc: PermissionMode) => Promise<PermissionState>
  requestPermission?: (desc: PermissionMode) => Promise<PermissionState>
}

type FileHandle = {
  kind: 'file'
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<{ write: (data: Blob | string) => Promise<void>; close: () => Promise<void> }>
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<DirectoryHandle>
}

/** Whether this browser can keep a folder linked and write into it. */
export function canLinkFolders(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as DirectoryPickerWindow
  return typeof w.showDirectoryPicker === 'function' && 'FileSystemWritableFileStream' in window
}

export type PickedFolder = {
  handle: DirectoryHandle
  /** Every file directly in the folder (not in subfolders), the sidecar excluded. */
  files: File[]
  sidecar: Sidecar | null
}

/** Ask for a folder with write access. Null when the person cancels. */
export async function pickWorkFolder(): Promise<PickedFolder | null> {
  const w = window as DirectoryPickerWindow
  let handle: DirectoryHandle
  try {
    handle = await w.showDirectoryPicker!({ mode: 'readwrite', id: 'lightframes-work' })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
  return readWorkFolder(handle)
}

export async function readWorkFolder(handle: DirectoryHandle): Promise<PickedFolder> {
  const files: File[] = []
  let sidecar: Sidecar | null = null
  for await (const entry of handle.values()) {
    if (entry.kind !== 'file') continue
    if (entry.name === SIDECAR_NAME) {
      sidecar = parseSidecar(await (await entry.getFile()).text())
      continue
    }
    if (entry.name.startsWith('.')) continue
    files.push(await entry.getFile())
  }
  files.sort((a, b) => a.name.localeCompare(b.name))
  return { handle, files, sidecar }
}

/** Write access to a linked folder: already granted, granted now (needs a click), or not. */
export async function folderPermission(handle: DirectoryHandle, request = false): Promise<boolean> {
  const desc: PermissionMode = { mode: 'readwrite' }
  try {
    if ((await handle.queryPermission?.(desc)) === 'granted') return true
    if (request) return (await handle.requestPermission?.(desc)) === 'granted'
  } catch {
    // A handle from a folder that is gone, or a browser without the call.
  }
  return false
}

async function writeFile(dir: DirectoryHandle, name: string, data: Blob | string): Promise<void> {
  const file = await dir.getFileHandle(name, { create: true })
  const writable = await file.createWritable()
  await writable.write(data)
  // The browser swaps the file in only on close, so a crash never leaves half a file.
  await writable.close()
}

export async function readSidecar(handle: DirectoryHandle): Promise<Sidecar | null> {
  try {
    const file = await (await handle.getFileHandle(SIDECAR_NAME)).getFile()
    return parseSidecar(await file.text())
  } catch {
    return null
  }
}

export function writeSidecar(handle: DirectoryHandle, sidecar: Sidecar): Promise<void> {
  return writeFile(handle, SIDECAR_NAME, serializeSidecar(sidecar))
}

/**
 * Save exported files into `subfolder` of the work folder, creating it when
 * needed. Existing files are never overwritten: a clash gets " (2)". Returns
 * the names written.
 */
export async function writeExports(
  handle: DirectoryHandle,
  subfolder: string,
  files: { name: string; data: Blob }[],
): Promise<string[]> {
  const dir = await handle.getDirectoryHandle(subfolder, { create: true })
  const taken = new Set<string>()
  for await (const entry of dir.values()) taken.add(entry.name.toLowerCase())
  const written: string[] = []
  for (const file of files) {
    const name = uniqueName(file.name, (candidate) => taken.has(candidate.toLowerCase()))
    taken.add(name.toLowerCase())
    await writeFile(dir, name, file.data)
    written.push(name)
  }
  return written
}
