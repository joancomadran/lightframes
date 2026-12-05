import { useEffect, useState } from 'react'
import { GuidedStepBoundary } from './GuidedStepBoundary'
import { usePresetThumbnails, type ThumbGeometry } from '../hooks/usePresetThumbnails'
import { useEditorLang } from '../hooks/useEditorLang'
import { trackGuidedExportClicked, trackGuidedLookApplied, trackGuidedStepDismissed, trackGuidedStepShown } from '../lib/analytics'
import { BUILTIN_PRESETS } from '../lib/builtinPresets'
import { GUIDED_LOOK_SLUGS, type GuidedLookSlug } from '../lib/guidedStep'
import { armDeferredReady } from '../lib/idle'
import type { EditorCopy } from '../lib/editorCopy'
import type { Preset } from '../types/edits'

/** Small enough for four live previews, large enough to read the grade. */
const GUIDE_THUMB_EDGE = 96

const shownPhotos = new Set<string>()

const LOOKS: { slug: GuidedLookSlug; preset: Preset }[] = GUIDED_LOOK_SLUGS.flatMap((slug) => {
  const preset = BUILTIN_PRESETS.find((item) => item.id === `builtin:${slug}`)
  return preset ? [{ slug, preset }] : []
})

type GuidedFirstStepProps = {
  photoId: string
  src: string
  geometry: ThumbGeometry
  selectedPresetId: string | null
  /** Keep it mounted (thumbs already started) but out of the way of a tool. */
  concealed: boolean
  onApply: (preset: Preset) => void
  onExport: () => void
  onDismiss: () => void
}

function lookText(copy: EditorCopy, slug: GuidedLookSlug): { short: string; name: string } {
  switch (slug) {
    case 'warm-film':
      return { short: copy.guided.warm, name: copy.guided.warmName }
    case 'bright-airy':
      return { short: copy.guided.bright, name: copy.guided.brightName }
    case 'bw':
      return { short: copy.guided.bw, name: copy.guided.bwName }
    case 'moody-forest':
      return { short: copy.guided.moody, name: copy.guided.moodyName }
  }
}

/**
 * The main preview starts its decode in an earlier effect. Thumbnails wait
 * for an idle slice, or a timer where the browser has no idle callback.
 */
function useDeferredSrc(src: string): string | null {
  const [ready, setReady] = useState<{ src: string } | null>(null)
  useEffect(() => armDeferredReady(() => setReady({ src })), [src])
  return ready?.src === src ? src : null
}

function GuidedFirstStepView({
  photoId,
  src,
  geometry,
  selectedPresetId,
  concealed,
  onApply,
  onExport,
  onDismiss,
}: GuidedFirstStepProps) {
  const { copy } = useEditorLang()
  const thumbSrc = useDeferredSrc(src)
  const thumbs = usePresetThumbnails(
    LOOKS.map((look) => look.preset),
    thumbSrc,
    geometry,
    GUIDE_THUMB_EDGE,
  )

  useEffect(() => {
    // Strict Mode runs effects twice in development. One show per photo is the real event.
    if (shownPhotos.has(photoId)) return
    shownPhotos.add(photoId)
    trackGuidedStepShown()
  }, [photoId])

  return (
    <section className="guided-step" aria-label={copy.guided.title} hidden={concealed || undefined}>
      <div className="guided-step__head">
        <p className="guided-step__title">{copy.guided.title}</p>
        <button
          type="button"
          className="guided-step__skip"
          onClick={() => {
            trackGuidedStepDismissed()
            onDismiss()
          }}
        >
          {copy.guided.skip}
        </button>
      </div>
      <div className="guided-step__row">
        <div className="guided-step__looks" role="group" aria-label={copy.guided.title}>
          {LOOKS.map(({ slug, preset }) => {
            const text = lookText(copy, slug)
            const thumb = thumbs[preset.id]
            const selected = selectedPresetId === preset.id
            return (
              <button
                key={slug}
                type="button"
                className={selected ? 'guided-step__look guided-step__look--on' : 'guided-step__look'}
                aria-pressed={selected}
                aria-label={copy.guided.apply(text.name)}
                onClick={() => {
                  onApply(preset)
                  trackGuidedLookApplied(slug)
                }}
              >
                <span className={`guided-step__thumb guided-step__thumb--${slug}`}>
                  {thumb ? <img src={thumb} alt="" /> : null}
                </span>
                <span className="guided-step__name">{text.short}</span>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="btn btn--accent guided-step__export"
          aria-label={copy.guided.exportLabel}
          onClick={() => {
            trackGuidedExportClicked()
            onExport()
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {copy.guided.export}
        </button>
      </div>
    </section>
  )
}

/** The strip. A render or effect error here removes the strip and leaves the editor mounted. */
export function GuidedFirstStep(props: GuidedFirstStepProps) {
  return (
    <GuidedStepBoundary>
      <GuidedFirstStepView {...props} />
    </GuidedStepBoundary>
  )
}
