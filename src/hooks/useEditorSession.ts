import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  batchSizeBucket,
  coarseExportReason,
  coarsePhotoLoadReason,
  presetImportTool,
  trackEditTools,
  trackExportCompleted,
  trackExportFailed,
  trackLocalTool,
  trackContinueCardContinue,
  trackContinueCardFresh,
  trackPhotoLoaded,
  trackPresetApplied,
  trackPresetsBackupExported,
  trackPresetsBackupImported,
  trackSessionRestored,
  trackToolUsed,
} from "../lib/analytics";
import { markGuidedExportDone } from "../lib/guidedStep";
import { consumeUpdateResume } from "../lib/appUpdate";
import { noteExportForInstall, requestSavedNotice } from "../lib/savedWork";
import { noteExportDone } from "../lib/survey";
import {
  canShareFiles,
  downloadBlob,
  downloadsBlocked,
  fetchSampleImage,
  fetchSampleImages,
  filesFromDrop,
  makeThumbnail,
  openImages,
  prefersExportHandoff,
  type OpenImagesResult,
  type SamplePhoto,
} from "../lib/files";
import { zipFiles } from "../lib/zip";
import { BUILTIN_PRESETS, isBuiltinPreset } from "../lib/builtinPresets";
import {
  FREE_PACK_PRESETS,
  freePackPresetBySlug,
  freePackPresetLabel,
  isFreePackPreset,
} from "../lib/freePackPresets";
import {
  FILM_PACK_PRESETS,
  filmPackPresetBySlug,
  filmPackPresetLabel,
  isFilmPackPreset,
} from "../lib/filmPackPresets";
import { hasFilmPack, hasWelcomePack } from "../lib/pro";
import {
  WELCOME_PACK_PRESETS,
  isWelcomePackPreset,
  welcomePackPresetBySlug,
  welcomePackPresetLabel,
} from "../lib/welcomePackPresets";
import { openFilmPackDialog } from "../hooks/useFilmPack";
import { openWelcomeCapture } from "../hooks/useWelcomePack";
import type { ContinueOffer } from "../components/ContinueCard";
import { useEditorLang } from "./useEditorLang";
import { setSourceKey } from "../lib/cutout";
import { type RenderSource } from "../lib/imageProcessing";
import {
  loadPasteGroups,
  pasteGroups,
  savePasteGroups,
  type PasteGroupId,
} from "../lib/pasteEdits";
import { exportEditedImage } from "../lib/renderPipeline";
import { exportFailedMessage } from "../lib/exportEncode";
import { denoiseForExport, isPro, upscaleForExport } from "../lib/pro";
import { withSourceMetadata } from "../lib/exifMeta";
import {
  createPreset,
  downloadAllPresetsJson,
  downloadPresetJson,
  loadPresets,
  isLightframesPresetBackup,
  readPresetsFromFile,
  savePresets,
  withoutPhotoOnly,
} from "../lib/presets";
import type { EditorCopy } from "../lib/editorCopy";
import { isHeicFile } from "../lib/heicDecode";
import { imageForSession } from "../lib/imageImport";
import {
  allowAnotherPhotoLoadAttempt,
  coalescePhotoLoadFailures,
  decodeObjectUrl,
  loadPhotoOnce,
  releaseDecodedObjectUrl,
  uniquePhotos,
} from "../lib/photoLoad";
import {
  decodeRawLinear,
  isRawFile,
} from "../lib/rawDecode";
import {
  clearSessionSnapshot,
  loadSessionSnapshot,
  peekSessionOffer,
  photosToPersisted,
  saveSessionSnapshot,
} from "../lib/sessionStore";
import {
  packStudioState,
  unpackStudioState,
  type PackedStudio,
} from "../lib/studioPersist";
import {
  jumpToState,
  photoTimeline,
  type HistoryEntry,
  type HistoryTimeline,
} from "../lib/editHistory";
import {
  DEFAULT_EDITS,
  DEFAULT_EXPORT_OPTIONS,
  blendEdits,
  cloneEdits,
  createLocalAdjustment,
  mergeEdits,
  isNeutralEdits,
  normalizeEdits,
  patchLocalAdjustment,
  type EditParams,
  type ExportOptions,
  type LocalAdjustmentPatch,
  type LocalAdjustmentType,
  type PhotoFlag,
  type PhotoSession,
  type Preset,
} from "../types/edits";
import { uid } from "../lib/uid";
import { processBatchIndividually } from "../lib/processBatchIndividually.js";

const ALL_SHIPPED_PRESETS = [...BUILTIN_PRESETS, ...FREE_PACK_PRESETS, ...WELCOME_PACK_PRESETS, ...FILM_PACK_PRESETS];

function coarseFileType(
  file: File,
): "raw" | "jpeg" | "png" | "webp" | "heic" | "other" {
  if (isRawFile(file)) return "raw";
  if (isHeicFile(file)) return "heic";
  const name = file.name.toLowerCase();
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "jpeg";
  if (name.endsWith(".png")) return "png";
  if (name.endsWith(".webp") || file.type.toLowerCase() === "image/webp")
    return "webp";
  return "other";
}

function presetAnalyticsKind(id: string): "builtin" | "saved" | "imported" | "free_pack" | "film_pack" | "welcome_pack" {
  if (isBuiltinPreset(id)) return "builtin";
  if (isFreePackPreset(id)) return "free_pack";
  if (isWelcomePackPreset(id)) return "welcome_pack";
  if (isFilmPackPreset(id)) return "film_pack";
  if (id.startsWith("import:")) return "imported";
  return "saved";
}

export type PanelId =
  | "adjust"
  | "color"
  | "effects"
  | "curve"
  | "crop"
  | "geometry"
  | "heal"
  | "liquify"
  | "local"
  | "presets";

/** Panels in tab order; Shift + 1…9, then 0, jumps to them. */
export const PANELS: { id: PanelId; label: string }[] = [
  { id: "adjust", label: "Adjust" },
  { id: "color", label: "Color" },
  { id: "effects", label: "Effects" },
  { id: "curve", label: "Tone curve" },
  { id: "crop", label: "Crop" },
  { id: "geometry", label: "Lens & perspective" },
  { id: "heal", label: "Retouch & AI" },
  { id: "liquify", label: "Liquify" },
  { id: "local", label: "Masks" },
  { id: "presets", label: "Presets" },
];

/** Which photos the filmstrip shows. */
export type FilmstripFilter =
  | "all"
  | "edited"
  | "unedited"
  | "picks"
  | "rejected"
  | "unflagged"
  | `stars-${1 | 2 | 3 | 4 | 5}`;

/** A photo counts as edited once any setting moves off the untouched original. */
export function isEdited(photo: PhotoSession): boolean {
  return !isNeutralEdits(photo.edits);
}

export function matchesFilter(
  photo: PhotoSession,
  filter: FilmstripFilter,
): boolean {
  if (filter === "all") return true;
  if (filter === "edited") return isEdited(photo);
  if (filter === "unedited") return !isEdited(photo);
  if (filter === "picks") return photo.flag === "pick";
  if (filter === "rejected") return photo.flag === "reject";
  if (filter === "unflagged") return photo.flag === null;
  return photo.rating >= Number(filter.slice(6));
}

async function makePhoto(
  file: File,
  edits?: EditParams,
): Promise<PhotoSession> {
  const image = await imageForSession(file);
  const objectUrl = URL.createObjectURL(image);
  try {
    // A supported extension/MIME type does not guarantee valid image data.
    // Decode once before accepting the file into the session.
    await decodeObjectUrl(objectUrl);
    const thumbnail = await makeThumbnail(image);
    return {
      id: uid(),
      name: file.name,
      path: file.name,
      objectUrl,
      file,
      edits: cloneEdits(edits ?? DEFAULT_EDITS),
      thumbnailUrl: thumbnail ? URL.createObjectURL(thumbnail) : objectUrl,
      rating: 0,
      flag: null,
    };
  } catch (error) {
    releaseDecodedObjectUrl(objectUrl);
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

export type Toast = {
  id: number;
  message: string;
  tone: "success" | "error";
};

/** Files waiting for a fresh tap so a phone can share or save them. */
export type ExportHandoff = {
  files: File[];
};

const TOAST_DURATION_MS = 3500;
/** Filmstrip JPEG already in memory. Larger than this is not the cheap thumb. */
const SESSION_THUMB_MAX = 250_000;

async function activeThumbBlob(
  photos: PhotoSession[],
  activeId: string | null,
): Promise<Blob | null> {
  const photo = photos.find((item) => item.id === activeId) ?? photos[0];
  if (!photo || photo.thumbnailUrl === photo.objectUrl) return null;
  try {
    const blob = await fetch(photo.thumbnailUrl).then((res) => res.blob());
    if (blob.size === 0 || blob.size > SESSION_THUMB_MAX) return null;
    if (blob.type && !blob.type.startsWith("image/")) return null;
    return blob;
  } catch {
    return null;
  }
}

/** Both restores report together, once per page load (Strict Mode remounts the hook). */
const restoreReport: { photos: number | null; presets: number | null; done: boolean } = {
  photos: null,
  presets: null,
  done: false,
};

function noteRestore(kind: "photos" | "presets", count: number) {
  if (restoreReport.done) return;
  restoreReport[kind] = count;
  if (restoreReport.photos === null || restoreReport.presets === null) return;
  restoreReport.done = true;
  if (restoreReport.photos === 0 && restoreReport.presets === 0) return;
  trackSessionRestored({
    photos: restoreReport.photos === 0 ? "0" : batchSizeBucket(restoreReport.photos),
    presets: restoreReport.presets > 0 ? "yes" : "no",
  });
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return decodeObjectUrl(url);
}

function describeLoadFailures(
  copy: EditorCopy,
  failed: { name: string; file: { name: string; type?: string }; error: unknown }[],
): string {
  const heic = failed.filter((item) => isHeicFile(item.file));
  if (heic.length === failed.length && failed.length === 1) {
    return copy.status.heicCorrupt(failed[0]!.name);
  }
  if (heic.length === failed.length && failed.length > 1) {
    return copy.status.heicCorruptMany(failed.length);
  }
  if (failed.length === 1) {
    const item = failed[0]!;
    const reason = coarsePhotoLoadReason(item.error);
    if (reason === "too_large") return copy.status.openFailedLarge(item.name);
    if (reason === "decode_error" || reason === "unsupported") {
      return copy.status.openFailedDecode(item.name);
    }
    return copy.status.openFailedGeneric(item.name);
  }
  return copy.status.openFailedMany(failed.length);
}

/** Full-resolution export source: RAWs are developed from the sensor data. */
export async function loadExportSource(
  photo: PhotoSession,
): Promise<RenderSource> {
  let source: RenderSource | null = null;
  if (isRawFile(photo.file)) {
    try {
      source = await decodeRawLinear(photo.file, { halfSize: false });
    } catch {
      // LibRaw could not develop it — export from the embedded JPEG instead.
    }
  }
  source ??= await loadImage(photo.objectUrl);
  // Reuse the preview's background cutout instead of finding the subject again.
  setSourceKey(source, photo.objectUrl);
  return source;
}

/** A photo's lens corrections, perspective and lens blur, which looks and resets leave alone. */
function geometryOf(edits: EditParams): Pick<EditParams, "lens" | "transform" | "lensBlur"> {
  const copy = cloneEdits(edits);
  return {
    ...(copy.lens ? { lens: copy.lens } : {}),
    ...(copy.transform ? { transform: copy.transform } : {}),
    ...(copy.lensBlur ? { lensBlur: copy.lensBlur } : {}),
  };
}

function revokeAll(photos: PhotoSession[]) {
  for (const photo of photos) {
    URL.revokeObjectURL(photo.objectUrl);
    if (photo.thumbnailUrl !== photo.objectUrl)
      URL.revokeObjectURL(photo.thumbnailUrl);
  }
}

export function useEditorSession({
  keyboard = true,
}: { keyboard?: boolean } = {}) {
  const { copy, lang, t } = useEditorLang();
  const presetLabel = (preset: { id: string; name: string }) =>
    isBuiltinPreset(preset.id)
      ? t(preset.name)
      : isFilmPackPreset(preset.id)
        ? filmPackPresetLabel(preset, lang)
        : isWelcomePackPreset(preset.id)
          ? welcomePackPresetLabel(preset, lang)
          : freePackPresetLabel(preset, lang);
  // Other modes (the collage studio) turn the editor's shortcuts off.
  const keyboardRef = useRef(keyboard);
  useEffect(() => {
    keyboardRef.current = keyboard;
  });
  const [photos, setPhotos] = useState<PhotoSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetsLoaded, setPresetsLoaded] = useState(false);
  /** The preset each photo wears and at what intensity; the panel shows the active photo's. */
  const [appliedPresets, setAppliedPresets] = useState<
    Record<string, { presetId: string; intensity: number }>
  >({});
  const selectedPresetId = activeId
    ? (appliedPresets[activeId]?.presetId ?? null)
    : null;
  const presetIntensity = activeId
    ? (appliedPresets[activeId]?.intensity ?? 100)
    : 100;
  const setAppliedPreset = useCallback(
    (ids: string[], presetId: string | null, intensity = 100) => {
      setAppliedPresets((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          if (presetId) next[id] = { presetId, intensity };
          else delete next[id];
        }
        return next;
      });
    },
    [],
  );
  /** Per-photo edits from before the current preset was applied, restored on remove. */
  const presetBaseRef = useRef(new Map<string, EditParams>());
  const [clipboard, setClipboard] = useState<{
    photoId: string;
    name: string;
    edits: EditParams;
  } | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteGroupIds, setPasteGroupIds] = useState(loadPasteGroups);
  const [status, setStatus] = useState(copy.status.openToBegin);
  const [compareMode, setCompareMode] = useState(false);
  const [splitMode, setSplitMode] = useState(false);
  // The split slider over the image is the main before/after view; it replaces a whole-image "Before".
  const toggleSplit = useCallback(() => {
    trackToolUsed("compare");
    setCompareMode(false);
    setSplitMode((v) => !v);
  }, []);
  const [showClipping, setShowClipping] = useState(false);
  const setShowClippingTracked = useCallback((value: boolean) => {
    trackToolUsed("histogram");
    setShowClipping(value);
  }, []);
  const [cropMode, setCropMode] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>(
    DEFAULT_EXPORT_OPTIONS,
  );
  const [panelFocus, setPanelFocus] = useState<PanelId>("adjust");
  const [filmstripFilter, setFilmstripFilter] =
    useState<FilmstripFilter>("all");
  const [filmstripVisible, setFilmstripVisible] = useState(true);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  /** Bumped whenever the undo or redo stack changes, so the history list re-reads them. */
  const [historyTick, setHistoryTick] = useState(0);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionOffer, setSessionOffer] = useState<ContinueOffer | null>(null);
  const [restoredStudio, setRestoredStudio] = useState<PackedStudio | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [exportHandoff, setExportHandoff] = useState<ExportHandoff | null>(null);

  const photosRef = useRef(photos);
  const sessionOfferRef = useRef<ContinueOffer | null>(null);
  const bootTakenRef = useRef(false);
  const aliveRef = useRef(true);
  const restoreRef = useRef<() => Promise<void>>(async () => {});
  const presetsRef = useRef(presets);
  const appliedPresetsRef = useRef(appliedPresets);
  const importDroppedRef = useRef<(files: File[]) => Promise<void>>(async () => {});
  const intensityRef = useRef(presetIntensity);
  const activeIdRef = useRef(activeId);
  const selectedIdsRef = useRef(selectedIds);
  const pastRef = useRef<HistoryEntry[]>([]);
  const futureRef = useRef<HistoryEntry[]>([]);
  const historyAnchorRef = useRef<EditParams | null>(null);
  const persistTimerRef = useRef(0);
  const persistNowRef = useRef<(() => Promise<void>) | null>(null);
  const toastTimerRef = useRef(0);
  const studioRef = useRef<PackedStudio | null>(null);
  const [studioTick, setStudioTick] = useState(0);

  const activePhoto = useMemo(
    () => photos.find((p) => p.id === activeId) ?? null,
    [photos, activeId],
  );

  const dismissToast = useCallback(() => {
    window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message: string, tone: Toast["tone"] = "success") => {
      window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        TOAST_DURATION_MS,
      );
    },
    [],
  );

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
    setHistoryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    presetsRef.current = presets;
  }, [presets]);

  useEffect(() => {
    appliedPresetsRef.current = appliedPresets;
  }, [appliedPresets]);

  useEffect(() => {
    intensityRef.current = presetIntensity;
  }, [presetIntensity]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  // Load presets once. Until this finishes nothing is written back, so an
  // empty initial state can never overwrite the stored presets.
  useEffect(() => {
    let cancelled = false;
    loadPresets()
      .then((loaded) => {
        if (cancelled) return;
        setPresets((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...loaded.filter((p) => !ids.has(p.id))];
        });
        setPresetsLoaded(true);
        noteRestore("presets", loaded.length);
      })
      .catch(() => {
        if (cancelled) return;
        setStatus(copy.status.presetsLoadFailed);
        noteRestore("presets", 0);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!presetsLoaded) return;
    savePresets(presets).catch(() => {
      setStatus(copy.status.presetsSaveFailed);
    });
  }, [presets, presetsLoaded]);

  useEffect(() => {
    return () => {
      aliveRef.current = false;
      const thumbUrl = sessionOfferRef.current?.thumbUrl;
      if (thumbUrl) URL.revokeObjectURL(thumbUrl);
      revokeAll(photosRef.current);
      window.clearTimeout(persistTimerRef.current);
      window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const dropOffer = useCallback(() => {
    const thumbUrl = sessionOfferRef.current?.thumbUrl;
    if (thumbUrl) {
      try {
        URL.revokeObjectURL(thumbUrl);
      } catch {
        // The card is going away either way.
      }
    }
    sessionOfferRef.current = null;
    setSessionOffer(null);
  }, []);

  // The saved session stays on disk until Continue. Opening something else drops it.
  const takeOverSavedSession = useCallback(async () => {
    bootTakenRef.current = true;
    const had = sessionOfferRef.current;
    dropOffer();
    if (had) {
      try {
        await clearSessionSnapshot();
      } catch {
        // The next save replaces whatever is still stored.
      }
      noteRestore("photos", 0);
    }
    setSessionReady(true);
  }, [dropOffer]);

  const startFreshSession = useCallback(async () => {
    if (bootTakenRef.current) return;
    bootTakenRef.current = true;
    dropOffer();
    trackContinueCardFresh();
    try {
      await clearSessionSnapshot();
    } catch {
      // The empty workspace save clears it again.
    }
    noteRestore("photos", 0);
    setSessionReady(true);
  }, [dropOffer]);

  const continueSavedSession = useCallback(async () => {
    if (bootTakenRef.current) return;
    bootTakenRef.current = true;
    dropOffer();
    trackContinueCardContinue();
    await restoreRef.current();
  }, [dropOffer]);

  useEffect(() => {
    restoreRef.current = async () => {
    try {
      const snap = await loadSessionSnapshot();
      if (!aliveRef.current) return;
      if (!snap || snap.photos.length === 0) {
        noteRestore("photos", 0);
        setSessionReady(true);
        return;
      }
      const studio = unpackStudioState(snap.studio);
      setStatus(copy.status.restoring(snap.photos.length));
      const next: PhotoSession[] = [];
      const restoreFailures: {
        name: string;
        file: File;
        error: unknown;
      }[] = [];
      let heicIndex = 0;
      const heicTotal = snap.photos.filter((item) =>
        isHeicFile({ name: item.fileName || item.name, type: item.fileType }),
      ).length;
      for (const item of snap.photos) {
        const file =
          item.file instanceof File
            ? item.file
            : new File([item.file], item.fileName || item.name, {
                type: item.fileType || "application/octet-stream",
              });
        if (isHeicFile(file)) {
          heicIndex += 1;
          setStatus(
            copy.status.decodingHeicFile(file.name, heicIndex, heicTotal),
          );
        }
        try {
          const photo = await loadPhotoOnce(file, () =>
            makePhoto(file, normalizeEdits(item.edits) ?? undefined),
          );
          photo.id = item.id;
          photo.rating = item.rating ?? 0;
          photo.flag = item.flag ?? null;
          next.push(photo);
        } catch (error) {
          // One bad file must not abort the rest or be written back and restored again.
          restoreFailures.push({ name: file.name, file, error });
        }
      }
      if (!aliveRef.current) {
        revokeAll(next);
        return;
      }
      if (restoreFailures.length > 0) {
        showToast(describeLoadFailures(copy, restoreFailures), "error");
      }
      if (next.length === 0) {
        setStatus(
          restoreFailures.length > 0
            ? copy.status.couldNotOpen(restoreFailures.length)
            : copy.status.restoreFailed,
        );
        noteRestore("photos", 0);
        return;
      }
      studioRef.current = studio;
      setRestoredStudio(studio);
      setPhotos(next);
      setActiveId(
        snap.activeId && next.some((p) => p.id === snap.activeId)
          ? snap.activeId
          : (next[0]?.id ?? null),
      );
      setSelectedIds(
        snap.selectedIds.filter((id) => next.some((p) => p.id === id)),
      );
      setStatus(copy.status.restored(next.length));
      noteRestore("photos", next.length);
    } catch {
      if (aliveRef.current) {
        setStatus(copy.status.restoreFailed);
        noteRestore("photos", 0);
      }
    } finally {
      if (aliveRef.current) setSessionReady(true);
    }
    };
  }, [copy, showToast]);

  // Peek only. Photos stay unloaded until Continue, so the card can show first.
  // Right after Reload for an update the person was mid-edit: their photos open at once.
  useEffect(() => {
    let cancelled = false;
    const resumeAfterUpdate = consumeUpdateResume();
    (async () => {
      try {
        const offer = await peekSessionOffer();
        if (cancelled) return;
        if (bootTakenRef.current) {
          noteRestore("photos", 0);
          return;
        }
        if (offer && offer.photoCount > 0 && resumeAfterUpdate) {
          bootTakenRef.current = true;
          await restoreRef.current();
          return;
        }
        if (offer && offer.photoCount > 0) {
          let thumbUrl: string | null = null;
          if (offer.thumb) {
            try {
              thumbUrl = URL.createObjectURL(offer.thumb);
            } catch {
              thumbUrl = null;
            }
          }
          const next: ContinueOffer = {
            ...offer,
            thumbUrl,
            offeredAt: Date.now(),
          };
          sessionOfferRef.current = next;
          setSessionOffer(next);
          return;
        }
      } catch {
        if (cancelled || bootTakenRef.current) return;
        bootTakenRef.current = true;
        await restoreRef.current();
        return;
      }
      if (!cancelled) {
        noteRestore("photos", 0);
        setSessionReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist session (debounced). persistNowRef writes the latest state at once, for flushSession.
  useEffect(() => {
    if (!sessionReady) return;
    const persist = async () => {
      if (photos.length === 0) {
        await clearSessionSnapshot();
        return;
      }
      const snapshot = {
        photos: photosToPersisted(photos),
        activeId,
        selectedIds,
        updatedAt: new Date().toISOString(),
        studio: studioRef.current,
      };
      const files = new Map(photos.map((p) => [p.id, p.file]));
      const thumb = await activeThumbBlob(photos, activeId);
      try {
        await saveSessionSnapshot(snapshot, files, thumb);
        requestSavedNotice({ photos: true });
      } catch {
        // The next edit tries again. IndexedDB failures stay off the canvas.
      }
    };
    persistNowRef.current = persist;
    window.clearTimeout(persistTimerRef.current);
    persistTimerRef.current = window.setTimeout(() => void persist(), 600);
  }, [photos, activeId, selectedIds, sessionReady, studioTick]);

  /** Writes the session now instead of after the debounce, e.g. before reloading for an update. */
  const flushSession = useCallback(async () => {
    window.clearTimeout(persistTimerRef.current);
    try {
      await persistNowRef.current?.();
    } catch {
      // Reload goes ahead; the Continue card still has the last saved state.
    }
  }, []);

  const rememberStudio = useCallback(
    (state: {
      format?: string | null;
      collage?: PackedStudio["collage"];
      carousel?: PackedStudio["carousel"];
    }) => {
      studioRef.current = packStudioState(state);
      setStudioTick((tick) => tick + 1);
    },
    [],
  );

  const pushHistory = useCallback(
    (photoId: string, edits: EditParams) => {
      pastRef.current.push({ photoId, edits: cloneEdits(edits) });
      if (pastRef.current.length > 100) pastRef.current.shift();
      futureRef.current = [];
      syncHistoryFlags();
    },
    [syncHistoryFlags],
  );

  const beginEdit = useCallback(() => {
    const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
    if (!photo) return;
    historyAnchorRef.current = cloneEdits(photo.edits);
  }, []);

  const commitEdit = useCallback(() => {
    const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
    const anchor = historyAnchorRef.current;
    historyAnchorRef.current = null;
    if (!photo || !anchor) return;
    if (JSON.stringify(anchor) === JSON.stringify(photo.edits)) return;
    pushHistory(photo.id, anchor);
  }, [pushHistory]);

  const applyEditsToPhoto = useCallback(
    (photoId: string, edits: EditParams) => {
      setPhotos((prev) =>
        prev.map((photo) =>
          photo.id === photoId ? { ...photo, edits: cloneEdits(edits) } : photo,
        ),
      );
    },
    [],
  );

  const updateEdits = useCallback(
    (patch: Partial<EditParams>, opts?: { commit?: boolean }) => {
      const id = activeIdRef.current;
      if (!id) return;
      if (opts?.commit) {
        const photo = photosRef.current.find((p) => p.id === id);
        if (photo) pushHistory(id, photo.edits);
      } else if (!historyAnchorRef.current) {
        beginEdit();
      }
      trackEditTools(patch);
      setPhotos((prev) =>
        prev.map((photo) =>
          photo.id === id
            ? { ...photo, edits: mergeEdits(photo.edits, patch) }
            : photo,
        ),
      );
    },
    [beginEdit, pushHistory],
  );

  const undo = useCallback(() => {
    const entry = pastRef.current.pop();
    if (!entry) return;
    const current = photosRef.current.find((p) => p.id === entry.photoId);
    if (current) {
      futureRef.current.push({
        photoId: entry.photoId,
        edits: cloneEdits(current.edits),
      });
    }
    applyEditsToPhoto(entry.photoId, entry.edits);
    setActiveId(entry.photoId);
    setStatus(copy.status.undo);
    syncHistoryFlags();
  }, [applyEditsToPhoto, syncHistoryFlags]);

  const redo = useCallback(() => {
    const entry = futureRef.current.pop();
    if (!entry) return;
    const current = photosRef.current.find((p) => p.id === entry.photoId);
    if (current) {
      pastRef.current.push({
        photoId: entry.photoId,
        edits: cloneEdits(current.edits),
      });
    }
    applyEditsToPhoto(entry.photoId, entry.edits);
    setActiveId(entry.photoId);
    setStatus(copy.status.redo);
    syncHistoryFlags();
  }, [applyEditsToPhoto, syncHistoryFlags]);

  /** The active photo's steps this session, for the history list. */
  const history = useMemo<HistoryTimeline | null>(() => {
    if (!activePhoto) return null;
    // historyTick stands in for the two stacks, which live in refs.
    void historyTick;
    return photoTimeline(
      pastRef.current,
      futureRef.current,
      activePhoto.id,
      activePhoto.edits,
    );
  }, [activePhoto, historyTick]);

  /** Show the active photo as it was at one step; later steps stay redoable. */
  const jumpToHistory = useCallback(
    (index: number) => {
      const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
      if (!photo) return;
      historyAnchorRef.current = null;
      const timeline = photoTimeline(
        pastRef.current,
        futureRef.current,
        photo.id,
        photo.edits,
      );
      if (index === timeline.current) return;
      const next = jumpToState(
        pastRef.current,
        futureRef.current,
        photo.id,
        timeline,
        index,
      );
      pastRef.current = next.past;
      futureRef.current = next.future;
      applyEditsToPhoto(photo.id, next.edits);
      syncHistoryFlags();
    },
    [applyEditsToPhoto, syncHistoryFlags],
  );

  const loadFiles = useCallback(
    async (files: File[], edits?: EditParams): Promise<PhotoSession[]> => {
      const batch = uniquePhotos(files);
      const heicFiles = batch.filter(isHeicFile);
      const rawCount = batch.filter(isRawFile).length;
      setStatus(
        heicFiles.length > 0 && rawCount === 0
          ? copy.status.decodingHeic(heicFiles.length)
          : rawCount > 0 && heicFiles.length === 0
            ? copy.status.openingRaw(rawCount)
            : copy.status.loadingImages,
      );

      // Keep imports sequential to avoid spiking memory with large RAW and HEIC batches.
      // A single corrupt or unsupported file must not discard successful imports.
      // Duplicate entries (a directory reader handing the same file back) are one load.
      let heicIndex = 0;
      const heicTotal = heicFiles.length;
      const { successful: next, failed } = await coalescePhotoLoadFailures(() =>
        processBatchIndividually(batch, (file) => {
          if (isHeicFile(file)) {
            heicIndex += 1;
            setStatus(
              copy.status.decodingHeicFile(file.name, heicIndex, heicTotal),
            );
          }
          return loadPhotoOnce(file, () => makePhoto(file, edits));
        }),
      );
      if (failed.length > 0) {
        const append = photosRef.current.length > 0;
        const summary =
          next.length > 0 || failed.length > 1
            ? copy.status.batchSkipped(next.length, failed.length, append && next.length > 0)
            : describeLoadFailures(
                copy,
                failed.map(({ item, error }) => ({
                  name: item.name,
                  file: item,
                  error,
                })),
              );
        showToast(summary, next.length > 0 ? "success" : "error");
      }
      const failures = failed;

      if (next.length === 0) {
        setStatus(
          failures.length > 0
            ? copy.status.couldNotOpen(failures.length)
            : copy.status.noneLoaded,
        );
        return [];
      }

      const append = photosRef.current.length > 0;
      setPhotos((prev) => (append ? [...prev, ...next] : next));
      if (!append) {
        pastRef.current = [];
        futureRef.current = [];
        syncHistoryFlags();
      }
      const focusId = next[0]?.id ?? null;
      setActiveId(focusId);
      setSelectedIds(focusId ? [focusId] : []);
      setStatus(
        copy.status.loaded(next.length, failures.length, append),
      );
      const types = new Set(next.map((photo) => coarseFileType(photo.file)));
      trackPhotoLoaded(types.size === 1 ? [...types][0]! : "other");
      return next;
    },
    [showToast, syncHistoryFlags],
  );

  /** Photos picked with the open dialog or dropped on the page. */
  const openPicked = useCallback(
    async (picked: Promise<OpenImagesResult>): Promise<PhotoSession[]> => {
      const { files, unsupportedOnly, presetFiles } = await picked;
      if (unsupportedOnly) {
        showToast(copy.status.unsupportedType, "error");
        if (photosRef.current.length === 0) {
          setStatus(copy.status.openToBegin);
        }
        return [];
      }
      let loaded: PhotoSession[] = [];
      if (files.length > 0) {
        // A new choice may be the file that just failed. Automatic restores do not come through here.
        allowAnotherPhotoLoadAttempt();
        await takeOverSavedSession();
        loaded = await loadFiles(files);
      }
      if (presetFiles.length > 0) await importDroppedRef.current(presetFiles);
      return loaded;
    },
    [loadFiles, showToast, takeOverSavedSession],
  );

  const handleOpen = useCallback(
    (opts?: { folder?: boolean }) =>
      openPicked(openImages({ ...opts, description: t("Images") })),
    [openPicked, t],
  );

  /** Run from the drop event itself: see filesFromDrop. */
  const handleDrop = useCallback(
    (dataTransfer: DataTransfer) => {
      trackToolUsed("drop_open");
      return openPicked(filesFromDrop(dataTransfer));
    },
    [openPicked],
  );

  /** First-visit demo: sample photos opened unedited, like a fresh RAW import. */
  const openSamples = useCallback(async (opts?: { retry?: boolean }) => {
    if (opts?.retry) allowAnotherPhotoLoadAttempt();
    setStatus(copy.status.loadingSamples);
    let files: File[];
    try {
      files = await fetchSampleImages();
    } catch {
      showToast(copy.status.samplesFailed, "error");
      setStatus(copy.status.openToBegin);
      return;
    }
    await takeOverSavedSession();
    const loaded = await loadFiles(files);
    if (loaded.length === 0) return;
    showToast(copy.status.samplesReady);
  }, [loadFiles, showToast, takeOverSavedSession]);

  /** One demo photo, from a thumbnail on the empty state. */
  const openSample = useCallback(
    async (name: SamplePhoto) => {
      allowAnotherPhotoLoadAttempt();
      setStatus(copy.status.loadingSamples);
      try {
        const file = await fetchSampleImage(name);
        await takeOverSavedSession();
        await loadFiles([file]);
      } catch {
        showToast(copy.status.samplesFailed, "error");
        if (photosRef.current.length === 0) {
          setStatus(copy.status.openToBegin);
        }
      }
    },
    [loadFiles, showToast, takeOverSavedSession],
  );

  /** Drop every open photo and its history; presets and the clipboard stay. */
  const clearWorkspace = useCallback(() => {
    const count = photosRef.current.length;
    revokeAll(photosRef.current);
    setPhotos([]);
    setActiveId(null);
    setSelectedIds([]);
    pastRef.current = [];
    futureRef.current = [];
    syncHistoryFlags();
    presetBaseRef.current.clear();
    setAppliedPresets({});
    setStatus(copy.status.cleared(count));
  }, [syncHistoryFlags]);

  /** Drop some photos and their history; the next photo in order becomes active. */
  const removePhotos = useCallback(
    (ids: string[]) => {
      const drop = new Set(ids);
      const current = photosRef.current;
      const removed = current.filter((p) => drop.has(p.id));
      if (removed.length === 0) return;
      const kept = current.filter((p) => !drop.has(p.id));
      revokeAll(removed);
      setPhotos(kept);

      let nextActive = activeIdRef.current;
      if (!nextActive || drop.has(nextActive)) {
        // The first kept photo after the removed active one, else the one before it.
        const from = current.findIndex((p) => p.id === nextActive);
        const after = current.slice(from + 1).find((p) => !drop.has(p.id));
        const before = current
          .slice(0, Math.max(0, from))
          .reverse()
          .find((p) => !drop.has(p.id));
        nextActive = (after ?? before)?.id ?? null;
      }
      setActiveId(nextActive);
      setSelectedIds(nextActive ? [nextActive] : []);

      pastRef.current = pastRef.current.filter((e) => !drop.has(e.photoId));
      futureRef.current = futureRef.current.filter(
        (e) => !drop.has(e.photoId),
      );
      syncHistoryFlags();
      for (const id of drop) presetBaseRef.current.delete(id);
      setAppliedPresets((prev) => {
        const next = { ...prev };
        for (const id of drop) delete next[id];
        return next;
      });
      setStatus(
        kept.length === 0
          ? copy.status.cleared(removed.length)
          : copy.status.removed(removed.length),
      );
    },
    [syncHistoryFlags],
  );

  const selectPhoto = useCallback(
    (id: string, opts?: { additive?: boolean; range?: boolean }) => {
      if (opts?.additive) {
        setSelectedIds((prev) => {
          if (prev.includes(id)) {
            const next = prev.filter((x) => x !== id);
            if (id === activeIdRef.current) {
              setActiveId(next[next.length - 1] ?? null);
            }
            return next.length > 0 ? next : [id];
          }
          // Keep the current primary/active photo when expanding the selection
          if (!activeIdRef.current) setActiveId(id);
          return prev.length > 0 ? [...prev, id] : [id];
        });
        return;
      }
      if (opts?.range && selectedIdsRef.current.length > 0) {
        const order = photosRef.current.map((p) => p.id);
        const anchor = activeIdRef.current ?? selectedIdsRef.current[0]!;
        const a = order.indexOf(anchor);
        const b = order.indexOf(id);
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          setSelectedIds(order.slice(lo, hi + 1));
          setActiveId(anchor);
          return;
        }
      }
      setActiveId(id);
      setSelectedIds([id]);
    },
    [],
  );

  // Select what the filmstrip shows: with Edited on, ⌘A then Export saves every edited photo.
  const selectAll = useCallback(() => {
    const ids = photosRef.current
      .filter((p) => matchesFilter(p, filterRef.current))
      .map((p) => p.id);
    setSelectedIds(ids);
    setStatus(copy.status.selected(ids.length));
  }, []);

  const resetEdits = useCallback(() => {
    const id = activeIdRef.current;
    if (!id) return;
    const photo = photosRef.current.find((p) => p.id === id);
    if (!photo) return;
    pushHistory(id, photo.edits);
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          edits: {
            ...cloneEdits(DEFAULT_EDITS),
            rotate: p.edits.rotate,
            crop: cloneEdits(p.edits).crop,
            heal: cloneEdits(p.edits).heal,
            liquify: cloneEdits(p.edits).liquify,
            background: { ...p.edits.background },
            ...geometryOf(p.edits),
          },
        };
      }),
    );
    presetBaseRef.current.delete(id);
    setAppliedPreset([id], null);
    setStatus(copy.status.editsReset);
  }, [pushHistory, setAppliedPreset]);

  const applyPresetAtIntensity = useCallback(
    (preset: Preset, intensity: number, targetIds?: string[]) => {
      const ids =
        targetIds ?? (activeIdRef.current ? [activeIdRef.current] : []);
      if (ids.length === 0) return;
      const amount = Math.min(100, Math.max(0, intensity)) / 100;
      setPhotos((prev) =>
        prev.map((photo) => {
          if (!ids.includes(photo.id)) return photo;
          const blended = blendEdits(DEFAULT_EDITS, preset.edits, amount);
          blended.rotate = photo.edits.rotate;
          blended.crop = cloneEdits(photo.edits).crop;
          blended.heal = cloneEdits(photo.edits).heal;
          blended.liquify = cloneEdits(photo.edits).liquify;
          blended.background = { ...photo.edits.background };
          delete blended.lens;
          delete blended.transform;
          delete blended.lensBlur;
          Object.assign(blended, geometryOf(photo.edits));
          return { ...photo, edits: blended };
        }),
      );
    },
    [],
  );

  const lockedFilmLook = (photoId: string | null) => {
    if (!photoId) return false;
    const presetId = appliedPresetsRef.current[photoId]?.presetId ?? "";
    if (isFilmPackPreset(presetId) && !hasFilmPack()) return true;
    if (isWelcomePackPreset(presetId) && !hasWelcomePack()) return true;
    return false;
  };

  const copyEdits = useCallback(() => {
    const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
      if (!photo) return;
    if (lockedFilmLook(photo.id)) {
      openFilmPackDialog("film_pack");
      return;
    }
    trackToolUsed("copy_edits");
    setClipboard({
      photoId: photo.id,
      name: photo.name,
      edits: cloneEdits(photo.edits),
    });
    setStatus(copy.status.copied(photo.name));
  }, []);

  /**
   * What a paste would do: the copied edits, or the active photo's when nothing
   * is copied (a "sync"), onto the selection minus the source photo.
   */
  const pastePlan = useMemo(() => {
    const active = photos.find((p) => p.id === activeId);
    const source =
      clipboard ??
      (active
        ? { photoId: active.id, name: active.name, edits: active.edits }
        : null);
    if (!source) return null;
    const pool =
      selectedIds.length > 0 ? selectedIds : activeId ? [activeId] : [];
    const targets = pool.filter(
      (id) => id !== source.photoId && photos.some((p) => p.id === id),
    );
    return { source, targets };
  }, [clipboard, photos, activeId, selectedIds]);
  const pastePlanRef = useRef(pastePlan);
  useEffect(() => {
    pastePlanRef.current = pastePlan;
  });

  const openPaste = useCallback(() => {
    const plan = pastePlanRef.current;
    if (!plan) return;
    if (plan.targets.length === 0) {
      setStatus(
        clipboard
          ? copy.status.pasteSelectTargets
          : copy.status.pasteNeedSelection,
      );
      return;
    }
    setPasteOpen(true);
  }, [clipboard]);

  const pasteEdits = useCallback(
    (groups: PasteGroupId[]) => {
      setPasteOpen(false);
      setPasteGroupIds(groups);
      savePasteGroups(groups);
      const plan = pastePlanRef.current;
      if (!plan || plan.targets.length === 0) return;
      const { source, targets } = plan;
      if (lockedFilmLook(source.photoId)) {
        openFilmPackDialog("film_pack");
        return;
      }
      for (const id of targets) {
        const photo = photosRef.current.find((p) => p.id === id);
        if (photo) pushHistory(id, photo.edits);
      }
      setPhotos((prev) =>
        prev.map((photo) =>
          targets.includes(photo.id)
            ? {
                ...photo,
                edits: pasteGroups(photo.edits, source.edits, groups),
              }
            : photo,
        ),
      );
      trackToolUsed("paste_edits");
      if (targets.length > 1) trackToolUsed("batch_apply");
      setStatus(copy.status.pasted(targets.length));
    },
    [pushHistory],
  );

  const savePreset = useCallback((name: string) => {
    const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
    if (!photo) return;
    if (lockedFilmLook(photo.id)) {
      openFilmPackDialog("film_pack");
      return;
    }
    const preset = createPreset(name, photo.edits);
    setPresets((prev) => [preset, ...prev]);
    requestSavedNotice();
    // The saved preset is the photo's own look, so there is nothing to revert to
    presetBaseRef.current.delete(photo.id);
    setAppliedPreset([photo.id], preset.id);
    setStatus(copy.status.savedPreset(preset.name));
  }, [setAppliedPreset]);

  const updateSelectedPreset = useCallback(() => {
    if (
      !selectedPresetId ||
      isBuiltinPreset(selectedPresetId) ||
      isFreePackPreset(selectedPresetId) ||
      isFilmPackPreset(selectedPresetId) ||
      isWelcomePackPreset(selectedPresetId) ||
      !activeIdRef.current
    )
      return;
    const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
    if (!photo) return;
    let updatedName = "";
    setPresets((prev) =>
      prev.map((preset) => {
        if (preset.id !== selectedPresetId) return preset;
        updatedName = preset.name;
        return {
          ...preset,
          edits: withoutPhotoOnly(photo.edits),
        };
      }),
    );
    setAppliedPreset([photo.id], selectedPresetId);
    setStatus(copy.status.updatedPreset(updatedName));
  }, [selectedPresetId, setAppliedPreset]);

  const applyPreset = useCallback(
    (preset: Preset) => {
      const targets =
        selectedIdsRef.current.length > 0
          ? selectedIdsRef.current
          : activeIdRef.current
            ? [activeIdRef.current]
            : [];
      for (const id of targets) {
        const photo = photosRef.current.find((p) => p.id === id);
        if (!photo) continue;
        pushHistory(id, photo.edits);
        // Switching presets keeps the original base, not the previous preset's look
        if (!presetBaseRef.current.has(id))
          presetBaseRef.current.set(id, cloneEdits(photo.edits));
      }
      setAppliedPreset(targets, preset.id, intensityRef.current);
      applyPresetAtIntensity(preset, intensityRef.current, targets);
      const previewOnly =
        (isFilmPackPreset(preset.id) && !hasFilmPack()) || (isWelcomePackPreset(preset.id) && !hasWelcomePack());
      setStatus(
        previewOnly
          ? copy.status.previewed(presetLabel(preset), targets.length)
          : copy.status.applied(presetLabel(preset), targets.length),
      );
      if (!previewOnly) {
        trackToolUsed("presets");
        if (targets.length > 1) trackToolUsed("batch_apply");
        trackPresetApplied(presetAnalyticsKind(preset.id));
      }
    },
    [applyPresetAtIntensity, pushHistory, setAppliedPreset],
  );

  const removePreset = useCallback(() => {
    const preset = [...ALL_SHIPPED_PRESETS, ...presetsRef.current].find(
      (p) => p.id === selectedPresetId,
    );
    const targets =
      selectedIdsRef.current.length > 0
        ? selectedIdsRef.current
        : activeIdRef.current
          ? [activeIdRef.current]
          : [];
    const restore = new Map<string, EditParams>();
    for (const id of targets) {
      const base = presetBaseRef.current.get(id);
      const photo = photosRef.current.find((p) => p.id === id);
      if (!base || !photo) continue;
      pushHistory(id, photo.edits);
      restore.set(id, base);
      presetBaseRef.current.delete(id);
    }
    if (restore.size > 0) {
      setPhotos((prev) =>
        prev.map((photo) => {
          const base = restore.get(photo.id);
          if (!base) return photo;
          const next = cloneEdits(base);
          next.rotate = photo.edits.rotate;
          next.crop = cloneEdits(photo.edits).crop;
          delete next.lens;
          delete next.transform;
          delete next.lensBlur;
          Object.assign(next, geometryOf(photo.edits));
          return { ...photo, edits: next };
        }),
      );
    }
    setAppliedPreset(targets, null);
    setStatus(
      preset
        ? copy.status.removedNamed(presetLabel(preset))
        : copy.status.presetRemoved,
    );
  }, [selectedPresetId, pushHistory, setAppliedPreset]);

  const setPresetIntensity = useCallback(
    (intensity: number) => {
      const next = Math.min(100, Math.max(0, Math.round(intensity)));
      const preset = [...ALL_SHIPPED_PRESETS, ...presetsRef.current].find(
        (p) => p.id === selectedPresetId,
      );
      const id = activeIdRef.current;
      if (!preset || !id) return;
      // Each photo keeps its own intensity: only the one on screen changes.
      setAppliedPreset([id], preset.id, next);
      applyPresetAtIntensity(preset, next, [id]);
      trackToolUsed("presets");
      setStatus(copy.status.intensity(presetLabel(preset), next));
    },
    [selectedPresetId, applyPresetAtIntensity, setAppliedPreset],
  );

  const deletePreset = useCallback((id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
    setAppliedPresets((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([, applied]) => applied.presetId !== id),
      ),
    );
    setStatus(copy.status.presetRemoved);
  }, []);

  const exportPreset = useCallback((preset: Preset) => {
    downloadPresetJson(preset);
    setStatus(copy.status.exportedPreset(preset.name));
  }, []);

  const exportAllPresets = useCallback(() => {
    const all = presetsRef.current;
    if (all.length === 0) return;
    downloadAllPresetsJson(all);
    trackPresetsBackupExported();
    setStatus(copy.status.exportedBackup(all.length));
  }, []);

  const importPreset = useCallback(async (file: File, opts?: { quiet?: boolean }) => {
    const empty = { ok: false, presets: 0, luts: 0, name: null as string | null };
    try {
      const sample = await file.slice(0, 8192).text();
      const imported = await readPresetsFromFile(file);
      const existing = new Set(presetsRef.current.map((p) => p.id));
      const fresh = imported.filter((p) => !existing.has(p.id));
      setPresets((prev) => [...fresh, ...prev]);
      const whole = await file.text();
      if (isLightframesPresetBackup(whole)) trackPresetsBackupImported();
      trackToolUsed(presetImportTool(file.name, sample));
      const luts = /\.cube$/i.test(file.name) ? imported.length : 0;
      const presets = luts > 0 ? 0 : imported.length;
      const name = imported.length === 1 ? imported[0]!.name : null;
      if (imported.length === 1) {
        const id = activeIdRef.current;
        const preset = imported[0]!;
        if (id) {
          const photo = photosRef.current.find((p) => p.id === id);
          if (photo) {
            pushHistory(id, photo.edits);
            if (!presetBaseRef.current.has(id))
              presetBaseRef.current.set(id, cloneEdits(photo.edits));
          }
          setAppliedPreset([id], preset.id);
          applyPresetAtIntensity(preset, 100, [id]);
        }
        if (!opts?.quiet) setStatus(copy.status.importedOne(preset.name));
        trackPresetApplied("imported");
      } else if (!opts?.quiet) {
        setStatus(
          copy.status.importedMany(fresh.length, imported.length),
        );
      }
      return { ok: true, presets, luts, name };
    } catch {
      if (!opts?.quiet) setStatus(copy.status.importFailed);
      return empty;
    }
  }, [applyPresetAtIntensity, pushHistory, setAppliedPreset]);

  const importDroppedPresets = useCallback(async (files: File[]) => {
    let presets = 0;
    let luts = 0;
    let failed = 0;
    let name: string | null = null;
    for (const file of files) {
      const result = await importPreset(file, { quiet: true });
      if (!result.ok) {
        failed += 1;
        continue;
      }
      presets += result.presets;
      luts += result.luts;
      if (files.length === 1) name = result.name;
    }
    if (presets + luts === 0) {
      showToast(copy.status.importFailed, "error");
      return;
    }
    showToast(copy.status.importedDrop(presets, luts, name, failed));
  }, [importPreset, showToast]);
  importDroppedRef.current = importDroppedPresets;

  const runExport = useCallback(
    async (options: ExportOptions) => {
      const targets =
        selectedIdsRef.current.length > 0
          ? selectedIdsRef.current
          : activeIdRef.current
            ? [activeIdRef.current]
            : [];
      if (targets.length === 0) return;
      if (!hasFilmPack()) {
        const locked = targets.some((id) => isFilmPackPreset(appliedPresets[id]?.presetId ?? ""));
        if (locked) {
          openFilmPackDialog("film_pack");
          return;
        }
      }
      if (!hasWelcomePack()) {
        const locked = targets.some((id) => isWelcomePackPreset(appliedPresets[id]?.presetId ?? ""));
        if (locked) {
          openWelcomeCapture();
          return;
        }
      }
      setExportOptions(options);
      // The dialog already shows the free limits; this keeps them whatever reaches here.
      const creator = isPro();
      const limits = denoiseForExport(options, creator);
      const upscale = upscaleForExport(options.upscale, creator, targets.length).upscale;
      if (upscale > 1) trackToolUsed("upscale");
      if (limits.denoise > 0) trackToolUsed("denoise");
      const effective = { ...options, denoise: limits.denoise, maxEdge: limits.maxEdge, upscale, logo: options.logo };
      setExportOpen(false);
      setStatus(
        targets.length > 1
          ? copy.status.exportingMany(targets.length)
          : copy.status.exporting,
      );
      const exportOnce = async () => {
        // The export may change the extension (a transparent cutout saves as PNG): report what was written.
        const written: { name: string; data: Blob }[] = [];
        let skipped = 0;
        for (const [index, id] of targets.entries()) {
          const photo = photosRef.current.find((p) => p.id === id);
          if (!photo) continue;
          const step =
            targets.length > 1 ? ` (${index + 1}/${targets.length})` : "";
          setStatus(
            isRawFile(photo.file)
              ? copy.status.developingFile(photo.name, step)
              : copy.status.exportingFile(photo.name, step),
          );
          const source = await loadExportSource(photo);
          const { blob: pixels, filename, upscaleSkipped } = await exportEditedImage(
            source,
            photo.edits,
            effective,
            photo.name,
            (stage, f) =>
              setStatus(
                (stage === "denoise" ? copy.status.denoising : copy.status.upscaling)(
                  photo.name,
                  Math.round(f * 100),
                  step,
                ),
              ),
          );
          const blob = await withSourceMetadata(
            pixels,
            photo.file,
            options.metadata,
          );
          written.push({ name: filename, data: blob });
          if (upscaleSkipped) skipped++;
        }
        const exportedMessage = (saved: string) => {
          const exported =
            written.length === 1
              ? copy.status.exportedOne(saved)
              : copy.status.exportedZip(written.length, saved);
          return skipped === 0
            ? exported
            : copy.status.notUpscaled(exported, skipped, targets.length);
        };
        const files = written.map(
          (item) => new File([item.data], item.name, { type: item.data.type || "image/jpeg" }),
        );
        // Phones: the share sheet needs a tap after rendering. Desktop downloads immediately.
        if (files.length > 0 && prefersExportHandoff() && canShareFiles(files)) {
          const message =
            files.length === 1 ? copy.export.readyOne : copy.export.readyMany(files.length);
          setExportHandoff({ files });
          setStatus(message);
          showToast(message);
          trackExportCompleted(written.length, options.format, options.metadata);
          markGuidedExportDone();
          noteExportForInstall();
          return;
        }
        // One photo downloads as itself; several come as one ZIP instead of a burst of downloads.
        let saved = written[0]?.name ?? "";
        if (written.length > 1) {
          setStatus(copy.status.zipping(written.length));
          saved = `lightframes-${new Date().toISOString().slice(0, 10)}-${written.length}-photos.zip`;
          downloadBlob(await zipFiles(written), saved);
        } else if (written[0]) {
          downloadBlob(written[0].data, written[0].name);
        }
        const message = exportedMessage(saved);
        setStatus(message);
        showToast(message);
        trackExportCompleted(
          written.length,
          options.format,
          options.metadata,
        );
        markGuidedExportDone();
        noteExportDone();
        noteExportForInstall();
      };
      try {
        await exportOnce();
      } catch (error) {
        const firstReason = coarseExportReason(error);
        const retryable =
          firstReason === "to_blob_null" ||
          firstReason === "encode" ||
          firstReason === "out_of_memory" ||
          firstReason === "worker_error";
        if (retryable) {
          try {
            await exportOnce();
            return;
          } catch (retryError) {
            const reason = coarseExportReason(retryError);
            const message = exportFailedMessage(reason, copy.status);
            trackExportFailed(options.format, reason);
            setStatus(message);
            showToast(message, "error");
            return;
          }
        }
        const message = exportFailedMessage(firstReason, copy.status);
        trackExportFailed(options.format, firstReason);
        setStatus(message);
        showToast(message, "error");
      }
    },
    [appliedPresets, showToast],
  );

  const completeExportHandoff = useCallback(() => {
    setExportHandoff(null);
    noteExportDone();
  }, []);

  const shareExportHandoff = useCallback(async () => {
    const files = exportHandoff?.files;
    if (!files || files.length === 0) return;
    try {
      await navigator.share({ files });
      completeExportHandoff();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast(copy.export.shareFailed, "error");
    }
  }, [completeExportHandoff, exportHandoff, showToast]);

  const saveExportHandoff = useCallback(async () => {
    const files = exportHandoff?.files;
    if (!files || files.length === 0) return;
    // The iPhone and iPad home screen app refuses downloads; its share sheet has Save Image.
    if (downloadsBlocked()) {
      await shareExportHandoff();
      return;
    }
    try {
      if (files.length === 1) {
        downloadBlob(files[0]!, files[0]!.name);
      } else {
        const saved = `lightframes-${new Date().toISOString().slice(0, 10)}-${files.length}-photos.zip`;
        downloadBlob(
          await zipFiles(files.map((file) => ({ name: file.name, data: file }))),
          saved,
        );
      }
      completeExportHandoff();
    } catch {
      showToast(copy.status.exportFailed, "error");
    }
  }, [completeExportHandoff, exportHandoff, shareExportHandoff, showToast]);

  const addLocal = useCallback(
    (
      type: LocalAdjustmentType,
      preset?: LocalAdjustmentPatch & { name?: string },
    ) => {
      const id = activeIdRef.current;
      if (!id) return;
      const photo = photosRef.current.find((p) => p.id === id);
      if (!photo) return;
      pushHistory(id, photo.edits);
      const created = createLocalAdjustment(type);
      const mask = preset
        ? { ...patchLocalAdjustment(created, preset), name: preset.name }
        : created;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                edits: {
                  ...cloneEdits(p.edits),
                  localAdjustments: [...p.edits.localAdjustments, mask],
                },
              }
            : p,
        ),
      );
      trackLocalTool(type);
      setPanelFocus("local");
      setStatus(
        // Through t() so /es/editor names the mask in Spanish; English stays "teeth", "radial"…
        copy.status.addedMask(
          t(preset?.name ?? type.charAt(0).toUpperCase() + type.slice(1)).toLowerCase(),
        ),
      );
    },
    [pushHistory, t],
  );

  const updateLocal = useCallback(
    (maskId: string, patch: LocalAdjustmentPatch) => {
      const id = activeIdRef.current;
      if (!id) return;
      const photo = photosRef.current.find((p) => p.id === id);
      const maskType = photo?.edits.localAdjustments.find((item) => item.id === maskId)?.type;
      if (maskType) trackLocalTool(maskType);
      if (!historyAnchorRef.current) beginEdit();
      setPhotos((prev) =>
        prev.map((photo) => {
          if (photo.id !== id) return photo;
          return {
            ...photo,
            edits: {
              ...cloneEdits(photo.edits),
              localAdjustments: photo.edits.localAdjustments.map((item) =>
                item.id === maskId ? patchLocalAdjustment(item, patch) : item,
              ),
            },
          };
        }),
      );
    },
    [beginEdit],
  );

  const removeLocal = useCallback(
    (maskId: string) => {
      const photo = photosRef.current.find((p) => p.id === activeIdRef.current);
      if (!photo) return;
      trackLocalTool(photo.edits.localAdjustments.find((item) => item.id === maskId)?.type);
      pushHistory(photo.id, photo.edits);
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photo.id
            ? {
                ...p,
                edits: {
                  ...cloneEdits(p.edits),
                  localAdjustments: p.edits.localAdjustments.filter(
                    (item) => item.id !== maskId,
                  ),
                },
              }
            : p,
        ),
      );
    },
    [pushHistory],
  );

  /** Rating / flag go to the whole selection. */
  const ratingTargets = () =>
    selectedIdsRef.current.length > 0
      ? selectedIdsRef.current
      : activeIdRef.current
        ? [activeIdRef.current]
        : [];

  const setRating = useCallback((rating: number) => {
    const targets = ratingTargets();
    if (targets.length === 0) return;
    const value = Math.min(5, Math.max(0, Math.round(rating)));
    setPhotos((prev) =>
      prev.map((p) => (targets.includes(p.id) ? { ...p, rating: value } : p)),
    );
    setStatus(
      value === 0
        ? copy.status.ratingCleared
        : copy.status.rated("★".repeat(value)),
    );
  }, []);

  const setFlag = useCallback((flag: PhotoFlag | null) => {
    const targets = ratingTargets();
    if (targets.length === 0) return;
    setPhotos((prev) =>
      prev.map((p) => (targets.includes(p.id) ? { ...p, flag } : p)),
    );
    setStatus(
      flag === "pick"
        ? copy.status.flaggedPick
        : flag === "reject"
          ? copy.status.flaggedReject
          : copy.status.flagRemoved,
    );
  }, []);

  const filterRef = useRef(filmstripFilter);
  useEffect(() => {
    filterRef.current = filmstripFilter;
  }, [filmstripFilter]);

  const visiblePhotos = useMemo(
    () => photos.filter((photo) => matchesFilter(photo, filmstripFilter)),
    [photos, filmstripFilter],
  );

  const stepFilmstrip = useCallback((delta: -1 | 1) => {
    const order = photosRef.current.filter((p) =>
      matchesFilter(p, filterRef.current),
    );
    if (order.length === 0) return;
    const idx = order.findIndex((p) => p.id === activeIdRef.current);
    const next =
      order[
        Math.min(order.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + delta))
      ];
    if (!next) return;
    setActiveId(next.id);
    setSelectedIds([next.id]);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!keyboardRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if ((mod && key === "z" && e.shiftKey) || (mod && key === "y")) {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && key === "c") {
        e.preventDefault();
        copyEdits();
        return;
      }
      if (mod && key === "v") {
        e.preventDefault();
        openPaste();
        return;
      }
      if (mod && key === "a") {
        e.preventDefault();
        selectAll();
        return;
      }
      if (mod && key === "e") {
        e.preventDefault();
        setExportOpen(true);
        return;
      }

      if (key === "\\" || key === "|") {
        e.preventDefault();
        trackToolUsed("compare");
        setCompareMode((v) => !v);
        return;
      }
      if (key === "r") {
        e.preventDefault();
        setCropMode((v) => !v);
        setPanelFocus("crop");
        return;
      }
      if (key === "g") {
        e.preventDefault();
        setFilmstripVisible((v) => !v);
        return;
      }
      if (key === "j") {
        e.preventDefault();
        trackToolUsed("histogram");
        setShowClipping((v) => !v);
        return;
      }
      // Shift + 1…9 picks a panel (e.code: Shift changes e.key on most layouts).
      const digit = /^Digit([0-9])$/.exec(e.code)?.[1];
      if (e.shiftKey && !mod && digit) {
        const panel = PANELS[digit === "0" ? 9 : Number(digit) - 1];
        if (panel) {
          e.preventDefault();
          setPanelFocus(panel.id);
          if (panel.id === "crop") setCropMode(true);
        }
        return;
      }
      if (!mod && !e.altKey && digit && Number(digit) <= 5) {
        setRating(Number(digit));
        return;
      }
      if (!mod && key === "p") {
        setFlag("pick");
        return;
      }
      if (!mod && key === "x") {
        setFlag("reject");
        return;
      }
      if (!mod && key === "u") {
        setFlag(null);
        return;
      }
      if (!mod && key === "m") {
        e.preventDefault();
        addLocal(e.shiftKey ? "radial" : "linear");
        return;
      }
      if (!mod && key === "k") {
        e.preventDefault();
        addLocal(e.shiftKey ? "subject" : "brush");
        return;
      }
      if (!mod && key === "q") {
        e.preventDefault();
        setPanelFocus("heal");
        return;
      }
      if (!mod && key === "l") {
        e.preventDefault();
        setPanelFocus("liquify");
        return;
      }
      if (key === "[" || key === "arrowup") {
        e.preventDefault();
        stepFilmstrip(-1);
        return;
      }
      if (key === "]" || key === "arrowdown") {
        e.preventDefault();
        stepFilmstrip(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    undo,
    redo,
    copyEdits,
    openPaste,
    selectAll,
    stepFilmstrip,
    setRating,
    setFlag,
    addLocal,
  ]);

  /**
   * `?intent=raw` from the RAW-to-JPG pages. A file picker cannot open without a click,
   * so the empty state asks for RAW files instead and the first click opens it.
   */
  const [openIntent] = useState<"raw" | null>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("intent") === "raw" ? "raw" : null,
  );
  const deepLinkDone = useRef(false);
  useEffect(() => {
    if (deepLinkDone.current) return;
    const params = new URLSearchParams(window.location.search);
    const intent = params.get("intent");
    const look = params.get("look");
    if (!intent && !look) return;
    deepLinkDone.current = true;

    if (look) {
      const preset = freePackPresetBySlug(look) ?? filmPackPresetBySlug(look) ?? welcomePackPresetBySlug(look);
      if (preset) {
        void (async () => {
          if (photosRef.current.length === 0) await openSamples();
          for (let i = 0; i < 40 && photosRef.current.length === 0; i++) {
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          applyPreset(preset);
          setPanelFocus("presets");
          if (isFilmPackPreset(preset.id) && !hasFilmPack()) openFilmPackDialog("film_pack");
        })();
      }
    }

    const editorPathname = window.location.pathname.startsWith("/es") ? "/es/editor" : "/editor";
    window.history.replaceState({}, "", editorPathname);
  }, [openSamples, applyPreset]);

  return {
    photos,
    sessionReady,
    sessionOffer,
    continueSavedSession,
    flushSession,
    startFreshSession,
    restoredStudio,
    rememberStudio,
    activePhoto,
    activeId,
    selectedIds,
    presets,
    selectedPresetId,
    presetIntensity,
    clipboard,
    status,
    compareMode,
    splitMode,
    showClipping,
    cropMode,
    exportOpen,
    exportOptions,
    panelFocus,
    filmstripVisible,
    canUndo,
    canRedo,
    toast,
    dismissToast,
    showToast,
    handleOpen,
    handleDrop,
    openIntent,
    openSamples,
    openSample,
    clearWorkspace,
    removePhotos,
    selectPhoto,
    selectAll,
    updateEdits,
    beginEdit,
    commitEdit,
    resetEdits,
    undo,
    redo,
    history,
    jumpToHistory,
    copyEdits,
    pastePlan,
    pasteOpen,
    pasteGroupIds,
    openPaste,
    closePaste: () => setPasteOpen(false),
    pasteEdits,
    savePreset,
    updateSelectedPreset,
    applyPreset,
    removePreset,
    setPresetIntensity,
    deletePreset,
    exportPreset,
    exportAllPresets,
    importPreset,
    exportHandoff,
    shareExportHandoff,
    saveExportHandoff,
    dismissExportHandoff: completeExportHandoff,
    setCompareMode,
    toggleSplit,
    setShowClipping: setShowClippingTracked,
    setCropMode,
    setExportOpen,
    setExportOptions,
    runExport,
    setPanelFocus,
    setFilmstripVisible,
    addLocal,
    updateLocal,
    removeLocal,
    setRating,
    setFlag,
    filmstripFilter,
    setFilmstripFilter,
    visiblePhotos,
  };
}
