import { useEffect, useSyncExternalStore } from 'react'
import { useEditorLang } from '../hooks/useEditorLang'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { usePro } from '../hooks/usePro'
import {
  coffeeTipPending,
  coffeeTipSnapshot,
  dismissCoffeeTipThisExport,
  installPromptVisible,
  markCoffeeTipOutcome,
  subscribeCoffeeTip,
} from '../lib/coffeeTip'
import { donateHref } from '../lib/starNudge'
import { installNudgeSnapshot, subscribeInstallNudge } from '../lib/savedWork'
import { CoffeeIcon } from './DonateButton'
import { QuietBoundary } from './QuietBoundary'

function CoffeeTipView() {
  const { copy } = useEditorLang()
  const text = copy.coffeeTip
  const creator = usePro()
  const { state } = useInstallPrompt()
  const nudge = useSyncExternalStore(subscribeInstallNudge, installNudgeSnapshot, () => ({ exports: 0 }))
  const pending = useSyncExternalStore(subscribeCoffeeTip, coffeeTipPending, () => false)
  const tip = useSyncExternalStore(subscribeCoffeeTip, coffeeTipSnapshot, () => ({ exports: 0 }))
  const surface = state.kind === 'prompt' ? 'chromium' : state.kind === 'manual' && state.platform === 'ios' ? 'ios' : 'none'
  const installShown = installPromptVisible(nudge, { supported: surface !== 'none', standalone: false })
  // Desktop counts the coffee tip before the install card. Wait until that count lands.
  const installCounted = nudge.exports >= tip.exports
  const blocked = creator || installShown
  const open = pending && installCounted && !blocked

  useEffect(() => {
    if (pending && installCounted && blocked) dismissCoffeeTipThisExport()
  }, [pending, installCounted, blocked])

  if (!open) return null

  const close = (outcome: 'dismissed' | 'clicked') => {
    markCoffeeTipOutcome(outcome)
  }

  return (
    <section className="quiet-card coffee-tip" aria-label={text.title}>
      <div className="coffee-tip__icon" aria-hidden="true">
        <CoffeeIcon size={18} />
      </div>
      <div className="quiet-card__body">
        <p className="quiet-card__title">{text.title}</p>
        <p className="quiet-card__meta">{text.message}</p>
        <div className="quiet-card__actions">
          <a
            className="btn btn--accent btn--sm coffee-tip__action"
            href={donateHref()}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => close('clicked')}
          >
            {text.action}
          </a>
          <button type="button" className="btn btn--ghost btn--sm coffee-tip__action" onClick={() => close('dismissed')}>
            {text.dismiss}
          </button>
        </div>
      </div>
      <button type="button" className="coffee-tip__close" aria-label={text.close} onClick={() => close('dismissed')}>
        ×
      </button>
    </section>
  )
}

/** Optional coffee ask after a successful export. Hidden for Creator, and never stacked with other prompts. */
export function CoffeeTip() {
  return (
    <QuietBoundary>
      <CoffeeTipView />
    </QuietBoundary>
  )
}
