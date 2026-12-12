import { useEditorLang } from '../hooks/useEditorLang'

type ExportHandoffBarProps = {
  count: number
  onShare: () => void
  onSave: () => void
  onDismiss: () => void
}

/** After a phone export finishes, Share and Save need a fresh tap. The file stays on the device. */
export function ExportHandoffBar({ count, onShare, onSave, onDismiss }: ExportHandoffBarProps) {
  const { copy } = useEditorLang()
  const text = copy.export
  return (
    <div className="export-handoff" role="status">
      <span className="export-handoff__label">{count > 1 ? text.readyMany(count) : text.readyOne}</span>
      <button type="button" className="btn btn--sm" onClick={onSave}>
        {text.save}
      </button>
      <button type="button" className="btn btn--sm btn--accent" onClick={onShare}>
        {text.share}
      </button>
      <button type="button" className="export-handoff__close" aria-label={text.close} onClick={onDismiss}>
        ×
      </button>
    </div>
  )
}
