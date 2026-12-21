import { useEffect, useState, type ReactNode } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'

type ConfirmDialogProps = {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  /** Shows a “Don't ask again” checkbox; its value is passed to onConfirm. */
  dontAskLabel?: string
  onConfirm: (dontAskAgain: boolean) => void
  onCancel: () => void
}

/** Destructive-action confirmation; Cancel holds focus so Enter never confirms by accident. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  dontAskLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useEditorLang()
  const [dontAsk, setDontAsk] = useState(false)
  // Every opening starts unticked: skipping the question is a choice made each time.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDontAsk(false)
  }
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div className="modal" role="alertdialog" aria-modal="true" aria-label={title}>
      <button type="button" className="modal__backdrop" aria-label={t('Cancel')} onClick={onCancel} />
      <div className="modal__card">
        <h2 className="panel__title">{title}</h2>
        <div className="confirm__body">{children}</div>
        {dontAskLabel && (
          <label className="confirm__skip">
            <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />
            {dontAskLabel}
          </label>
        )}
        <div className="modal__actions">
          <button type="button" className="btn" autoFocus onClick={onCancel}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn btn--danger" onClick={() => onConfirm(dontAsk)}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
