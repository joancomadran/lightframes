import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'

export type DockItem = {
  id: string
  label: string
  icon: ReactNode
  active?: boolean
  /** Set apart from the items above it. */
  extra?: boolean
  /** A tool with Creator features: its name gets the Creator gradient. */
  creator?: boolean
  onSelect: () => void
}

type PhoneDockProps = {
  photoCount: number
  /** The photo list, shown in the tray the photos button unfolds. */
  filmstrip: ReactNode
  /** Floats over the stage alongside the buttons (the editor's histogram). */
  overlay?: ReactNode
  /**
   * With no photos loaded, the photos button opens the file picker instead of an empty tray.
   * Same path as the header Open button (RAW, multi-select, Option/Alt for a folder).
   */
  onAddPhotos?: (opts?: { folder?: boolean }) => void
  /** Brush button with a list of tools (editor), or a settings button that opens the sheet (studios). */
  action?:
    | { kind: 'menu'; items: DockItem[] }
    | { kind: 'toggle'; label: string; open: boolean; onToggle: () => void }
  /** While a tool is open, a small button over the action one that leaves it. */
  exit?: { label: string; onExit: () => void } | null
  /** True while the photo tray is unfolded. */
  onPhotosTray?: (open: boolean) => void
}

const CLOSE_PATH = <path d="M18 6 6 18M6 6l12 12" />

/** Counter-clockwise arrow: back to where the photo started. */
export const RESET_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
)

const BRUSH_ICON = (
  <>
    <path d="m14.622 17.897-10.68-2.913" />
    <path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z" />
    <path d="M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15" />
  </>
)

const SLIDERS_ICON = (
  <>
    <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
    <circle cx="15" cy="6" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="17" cy="18" r="2" />
  </>
)

function DockIcon({ size = 22, children }: { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

/**
 * Phone controls floating over the stage: a photos button bottom-left that unfolds the photo list,
 * and an action button bottom-right — the editor's list of tools, or a studio's settings sheet.
 */
export function PhoneDock({ photoCount, filmstrip, overlay, onAddPhotos, action, exit, onPhotosTray }: PhoneDockProps) {
  const { copy } = useEditorLang()
  const dock = copy.dock
  const addDirectly = photoCount < 1 && Boolean(onAddPhotos)
  const [open, setOpen] = useState<'menu' | 'photos' | null>(null)
  const menuRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    onPhotosTray?.(open === 'photos')
  }, [open, onPhotosTray])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (open !== 'menu') return
    const menu = menuRef.current
    if (!menu) return
    // Keep the tools nearest the button on screen when the list is taller than the photo.
    menu.scrollTop = menu.scrollHeight
  }, [open])

  if (photoCount < 1 && open === 'photos') setOpen(null)

  const items = action?.kind === 'menu' ? action.items : []
  const actionOn = action?.kind === 'menu' ? open === 'menu' : Boolean(action?.kind === 'toggle' && action.open)

  return (
    <div className="phone-dock">
      {overlay}

      {/* Any tap outside the tool list closes it instead of reaching the photo. */}
      {open === 'menu' && (
        <button type="button" className="phone-dock__scrim" aria-label={dock.closeTools} onClick={() => setOpen(null)} />
      )}

      {open === 'photos' && <div className="phone-dock__tray">{filmstrip}</div>}

      {open === 'menu' && (
        <ul className="phone-dock__menu" aria-label={dock.editingTools} ref={menuRef}>
          {items.map((item, index) => (
            <li
              key={item.id}
              className={item.extra ? 'phone-dock__menu-extra' : undefined}
              style={{ animationDelay: `${(items.length - 1 - index) * 18}ms` }}
            >
              <button
                type="button"
                className={item.active ? 'phone-dock__tool phone-dock__tool--active' : 'phone-dock__tool'}
                aria-current={item.active || undefined}
                onClick={() => {
                  setOpen(null)
                  item.onSelect()
                }}
              >
                <span className={item.creator ? 'phone-dock__tool-label creator-text' : 'phone-dock__tool-label'}>{item.label}</span>
                <span className="phone-dock__tool-icon">{item.icon}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className={open === 'photos' ? 'phone-fab phone-fab--photos phone-fab--on' : 'phone-fab phone-fab--photos'}
        aria-label={addDirectly ? copy.filmstrip.addPhotos : open === 'photos' ? dock.hidePhotos : dock.showPhotos}
        aria-expanded={addDirectly ? undefined : open === 'photos'}
        title={addDirectly ? copy.toolbar.openTitle : undefined}
        onClick={(e) => {
          if (addDirectly) {
            onAddPhotos?.({ folder: e.altKey })
            return
          }
          setOpen((v) => (v === 'photos' ? null : 'photos'))
        }}
      >
        <DockIcon>
          <path d="M18 22H4a2 2 0 0 1-2-2V6" />
          <path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18" />
          <circle cx="12" cy="8" r="2" />
          <rect width="16" height="16" x="6" y="2" rx="2" />
        </DockIcon>
        {photoCount > 1 && <span className="phone-fab__count">{photoCount}</span>}
      </button>

      {/* The tool list unfolds from the same spot, so the exit button steps aside while it is open. */}
      {exit && open !== 'menu' && (
        <button
          type="button"
          className="phone-fab phone-fab--exit"
          aria-label={exit.label}
          title={exit.label}
          onClick={() => {
            setOpen(null)
            exit.onExit()
          }}
        >
          <DockIcon size={18}>{CLOSE_PATH}</DockIcon>
        </button>
      )}

      {action && (
        <button
          type="button"
          className={actionOn ? 'phone-fab phone-fab--tools phone-fab--on' : 'phone-fab phone-fab--tools'}
          aria-label={action.kind === 'menu' ? (actionOn ? dock.closeTools : dock.editingTools) : action.label}
          aria-expanded={actionOn}
          onClick={() => {
            if (action.kind === 'menu') {
              setOpen((v) => (v === 'menu' ? null : 'menu'))
            } else {
              setOpen(null)
              action.onToggle()
            }
          }}
        >
          <DockIcon>{actionOn ? CLOSE_PATH : action.kind === 'menu' ? BRUSH_ICON : SLIDERS_ICON}</DockIcon>
        </button>
      )}
    </div>
  )
}

/** The editor's histogram entry in the tools menu. */
export function HistogramIcon() {
  return (
    <DockIcon size={18}>
      <path d="M3 20h18" />
      <path d="M3 20c2-1 3-9 5-9s2.5 5 4 5 2-11 4-11 3 13 5 15" />
    </DockIcon>
  )
}

/** The studios' settings glyph, sized for a sheet title. */
export function SettingsIcon() {
  return <DockIcon size={16}>{SLIDERS_ICON}</DockIcon>
}

/** Top of a phone sheet: title and close button. Swiping the head down also closes it. */
export function PhoneSheetHead({
  icon,
  title,
  onClose,
  tabsRef,
  reset,
  ...swipe
}: {
  icon: ReactNode
  title: ReactNode
  onClose: () => void
  /** Slot for the open tool's section tabs. With tabs in it, the title is read but not shown. */
  tabsRef?: (node: HTMLDivElement | null) => void
  /** Puts the open tool back to its starting values. Dimmed while there is nothing to undo. */
  reset?: { label: string; disabled: boolean; onReset: () => void }
} & HTMLAttributes<HTMLDivElement>) {
  const { copy } = useEditorLang()
  return (
    <div className="sheet-head" {...swipe}>
      <div className="sheet-head__row">
        <span className="sheet-head__title">
          <span className="sheet-head__icon">{icon}</span>
          <span className="sheet-head__name">{title}</span>
        </span>
        {tabsRef && <div className="sheet-head__tabs" ref={tabsRef} />}
        {reset && (
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon sheet-head__reset"
            aria-label={reset.label}
            title={reset.label}
            disabled={reset.disabled}
            onClick={reset.onReset}
          >
            {RESET_ICON}
          </button>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--sm btn--icon sheet-head__close"
          aria-label={copy.dock.closeTools}
          title={copy.dock.close}
          onClick={onClose}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {CLOSE_PATH}
          </svg>
        </button>
      </div>
    </div>
  )
}
