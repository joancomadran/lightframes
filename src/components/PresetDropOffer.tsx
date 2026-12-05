import { useEffect } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'

type PresetDropOfferProps = {
  count: number
  onImport: () => void
  onDismiss: () => void
}

/** A dropped .xmp is a preset. Confirm before importing it. */
export function PresetDropOffer({ count, onImport, onDismiss }: PresetDropOfferProps) {
  const { copy } = useEditorLang()
  const text = copy.xmpDrop

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  return (
    <div className="modal" role="alertdialog" aria-modal="true" aria-label={text.title}>
      <button type="button" className="modal__backdrop" aria-label={text.cancel} onClick={onDismiss} />
      <div className="modal__card">
        <h2 className="panel__title">{text.title}</h2>
        <div className="confirm__body">
          <p>{text.body(count)}</p>
        </div>
        <div className="modal__actions">
          <button type="button" className="btn" autoFocus onClick={onDismiss}>
            {text.cancel}
          </button>
          <button type="button" className="btn btn--accent" onClick={onImport}>
            {count === 1 ? text.confirm : text.confirmMany}
          </button>
        </div>
      </div>
    </div>
  )
}
