import { useEditorLang } from '../hooks/useEditorLang'
import { retryModel, type ModelId } from '../lib/ai'

/** Download or init failed. Retry starts the load again instead of leaving the tool stuck. */
export function ModelProblem({ model }: { model: ModelId }) {
  const { copy } = useEditorLang()
  return (
    <p className="field-hint heal-status heal-status--error model-error" role="alert">
      <span>{copy.model.loadFailed}</span>
      <button type="button" className="btn btn--sm" onClick={() => retryModel(model)}>
        {copy.model.retry}
      </button>
    </p>
  )
}
