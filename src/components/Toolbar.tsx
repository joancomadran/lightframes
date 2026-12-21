import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { APP_VERSION } from '../lib/appUpdate'
import { AppLoader } from './AppMark'
import { HistoryMenu } from './HistoryMenu'
import type { HistoryTimeline } from '../lib/editHistory'

type ToolbarProps = {
  mode: ToolbarMode
  onModeChange: (mode: ToolbarMode) => void
  canExport: boolean
  canEdit: boolean
  canPaste: boolean
  canUndo: boolean
  canRedo: boolean
  history: HistoryTimeline | null
  onJumpHistory: (index: number) => void
  status: string
  selectionCount: number
  onOpen: (opts?: { folder?: boolean }) => void
  onUndo: () => void
  onRedo: () => void
  onCopy: () => void
  onPaste: () => void
  onExport: () => void
  onShowShortcuts: () => void
  onClearWorkspace: () => void
  children?: ReactNode
}

type ToolbarMode = 'edit' | 'collage' | 'design' | 'parallax'

const MODES: { id: ToolbarMode; icon: ReactNode }[] = [
  {
    id: 'edit',
    icon: (
      <>
        <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
        <circle cx="15" cy="6" r="2" />
        <circle cx="9" cy="12" r="2" />
        <circle cx="17" cy="18" r="2" />
      </>
    ),
  },
  {
    id: 'collage',
    icon: (
      <>
        <rect x="3" y="3" width="8" height="18" rx="1.5" />
        <rect x="13" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" />
      </>
    ),
  },
  {
    id: 'design',
    icon: (
      <>
        <path d="M4 7V5h16v2" />
        <path d="M12 5v14" />
        <path d="M9 19h6" />
      </>
    ),
  },
  {
    id: 'parallax',
    icon: (
      <>
        <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
        <path d="M12 12 4 7.5" />
        <path d="M12 12v9" />
        <path d="m12 12 8-4.5" />
      </>
    ),
  },
]

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

export function Toolbar({
  mode,
  onModeChange,
  canExport,
  canEdit,
  canPaste,
  canUndo,
  canRedo,
  history,
  onJumpHistory,
  status,
  selectionCount,
  onOpen,
  onUndo,
  onRedo,
  onCopy,
  onPaste,
  onExport,
  onShowShortcuts,
  onClearWorkspace,
  children,
}: ToolbarProps) {
  const { copy } = useEditorLang()
  const tx = copy.toolbar
  const editing = mode === 'edit'
  const modeLabel = { edit: tx.edit, collage: tx.collage, design: tx.design, parallax: tx.parallax }
  const modeTitle = { edit: tx.editTitle, collage: tx.collageTitle, design: tx.designTitle, parallax: tx.parallaxTitle }
  const { state: installState, install } = useInstallPrompt()
  const [menuOpen, setMenuOpen] = useState(false)
  // The launch hint duplicates the empty state, so the compact status chip skips it.
  const [initialStatus] = useState(status)
  // Every in-progress message ("Restoring 3 images…", "Exporting…") carries an ellipsis.
  const busy = status.includes('…')
  const menuRef = useRef<HTMLDivElement>(null)

  // The overflow menu closes on any outside press or Escape.
  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const menuAction = (action: () => void) => () => {
    setMenuOpen(false)
    action()
  }

  return (
    <header
      className={['toolbar', editing && 'toolbar--edit', editing && !canEdit && 'toolbar--empty'].filter(Boolean).join(' ')}
    >
      <div className="toolbar__brand">
        <span className="brand-mark" aria-hidden="true" />
        {/* Logo, not a second page title. The visible h1 is the empty-state headline. */}
        <p className="brand-name">Lightframes</p>
        <div className="mode-switch" role="tablist" aria-label={tx.mode}>
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={mode === m.id ? 'mode-switch__btn mode-switch__btn--active' : 'mode-switch__btn'}
              title={modeTitle[m.id]}
              onClick={() => onModeChange(m.id)}
            >
              <svg {...iconProps} width={16} height={16}>
                {m.icon}
              </svg>
              <span className="mode-switch__label">{modeLabel[m.id]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="toolbar__actions">
        <button
          type="button"
          className="btn btn--labelled toolbar__open"
          title={tx.openTitle}
          onClick={(e) => onOpen({ folder: e.altKey })}
        >
          <svg {...iconProps} className="btn__icon">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span className="btn__label">{tx.open}</span>
        </button>
        {editing && (
          <>
            <span className="toolbar__group toolbar__history">
              <button
                type="button"
                className="btn btn--icon"
                onClick={onUndo}
                disabled={!canUndo}
                title={tx.undoTitle}
                aria-label={tx.undo}
              >
                <svg {...iconProps}>
                  <path d="M9 14 4 9l5-5" />
                  <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
                </svg>
              </button>
              <button
                type="button"
                className="btn btn--icon"
                onClick={onRedo}
                disabled={!canRedo}
                title={tx.redoTitle}
                aria-label={tx.redo}
              >
                <svg {...iconProps}>
                  <path d="m15 14 5-5-5-5" />
                  <path d="M20 9H10a6 6 0 0 0 0 12h3" />
                </svg>
              </button>
              <HistoryMenu history={history} onJump={onJumpHistory} iconProps={iconProps} />
            </span>
            <span className="toolbar__group toolbar__secondary">
              <button
                type="button"
                className="btn btn--icon"
                onClick={onCopy}
                disabled={!canEdit}
                title={tx.copyTitle}
                aria-label={tx.copy}
              >
                <svg {...iconProps}>
                  <rect x="8" y="8" width="13" height="13" rx="2" />
                  <path d="M4 16a2 2 0 0 1-1-1.73V5a2 2 0 0 1 2-2h9.27A2 2 0 0 1 16 4" />
                </svg>
              </button>
              <button
                type="button"
                className="btn btn--icon"
                onClick={onPaste}
                disabled={!canEdit || !canPaste}
                title={tx.pasteTitle}
                aria-label={tx.paste}
              >
                <svg {...iconProps}>
                  <rect x="8" y="2" width="8" height="4" rx="1" />
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                </svg>
              </button>
            </span>

            <div className="toolbar__more" ref={menuRef}>
              <button
                type="button"
                className="btn btn--icon"
                aria-label={tx.more}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <svg {...iconProps}>
                  <circle cx="5" cy="12" r="1" fill="currentColor" />
                  <circle cx="12" cy="12" r="1" fill="currentColor" />
                  <circle cx="19" cy="12" r="1" fill="currentColor" />
                </svg>
              </button>
              {menuOpen && (
                <div className="menu" role="menu" aria-label={tx.more}>
                      <button
                    type="button"
                    role="menuitem"
                    className="menu__item"
                    disabled={!canEdit}
                    onClick={menuAction(onCopy)}
                  >
                    {tx.copy}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="menu__item"
                    disabled={!canEdit || !canPaste}
                    onClick={menuAction(onPaste)}
                  >
                    {tx.pasteMenu}
                    {selectionCount > 1 && <span className="menu__hint">{selectionCount}</span>}
                  </button>
                  <a
                    role="menuitem"
                    className="menu__item"
                    href="https://github.com/joancomadran/lightframes"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenuOpen(false)}
                  >
                    {tx.star}
                    <svg className="menu__star" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <path d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.61a.75.75 0 0 1 .41 1.28l-3.04 2.96.72 4.18a.75.75 0 0 1-1.09.79L8 12.31l-3.75 1.98a.75.75 0 0 1-1.09-.79l.72-4.18L.84 6.36a.75.75 0 0 1 .41-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25z" />
                    </svg>
                  </a>
                  {installState.kind === 'prompt' && (
                    <button
                      type="button"
                      role="menuitem"
                      className="menu__item"
                      onClick={menuAction(() => void install())}
                    >
                      {tx.install}
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="menu__item menu__item--danger"
                    disabled={!canEdit}
                    onClick={menuAction(onClearWorkspace)}
                  >
                    {tx.clear}
                  </button>
                  <p className="menu__note">{tx.moreNote}</p>
                  {/* Which build is open: what to quote in a bug report, and what Reload moves past. */}
                  <p className="menu__version">{copy.update.current(APP_VERSION)}</p>
                </div>
              )}
            </div>
          </>
        )}

        <button type="button" className="btn btn--accent toolbar__export" onClick={onExport} disabled={!canExport}>
          <svg className="toolbar__export-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {tx.export}
        </button>
        <button
          type="button"
          className="btn btn--icon toolbar__secondary toolbar__keyboard"
          hidden={!editing}
          onClick={onShowShortcuts}
          title={tx.shortcutsTitle}
          aria-label={tx.shortcuts}
        >
          <svg {...iconProps}>
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10" />
          </svg>
        </button>
      </div>

      <p
        key={status}
        className={[
          'toolbar__status',
          status === initialStatus && 'toolbar__status--initial',
          busy && 'toolbar__status--busy',
        ].filter(Boolean).join(' ')}
        role="status"
        aria-busy={busy}
        title={status || undefined}
      >
        {busy && <AppLoader />}
        <span className="toolbar__status-text">{status}</span>
      </p>
      {children}
    </header>
  )
}
