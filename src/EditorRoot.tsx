import { StrictMode, useEffect } from 'react'
import { Analytics } from '@vercel/analytics/react'
import App from './App'
import { openFilmPackDialog } from './hooks/useFilmPack'
import { trackEditorOpened } from './lib/analytics'
import { checkoutIdFromSearch, listenForCheckoutActivation } from './lib/checkoutActivate'
import { recordReturningVisit } from './lib/returningVisit'
import { filmCheckoutReturnPath } from './site/filmPack'
import './index.css'

// iOS Safari only hands touches to the page where it sees a listener, and React listens on the
// island root, which has no box (display: contents): taps and drags on the photo never arrived.
window.addEventListener('pointerdown', () => {}, { passive: true })

function isFilmCheckoutReturn(): boolean {
  const params = new URLSearchParams(window.location.search)
  return params.get('checkout') === 'success' && params.get('product') === 'film' && Boolean(checkoutIdFromSearch(window.location.search))
}

/** The editor island mounted by src/pages/editor.astro and src/pages/es/editor.astro. */
export default function EditorRoot() {
  useEffect(() => {
    trackEditorOpened()
    recordReturningVisit()

    const spanishReturn = filmCheckoutReturnPath(window.location.pathname, window.location.search)
    if (spanishReturn) {
      window.location.replace(spanishReturn)
      return
    }

    const filmReturn = isFilmCheckoutReturn()
    if (filmReturn) openFilmPackDialog('film_pack', false, 'pending')

    listenForCheckoutActivation(
      (kind) => {
        if (filmReturn || kind === 'film') openFilmPackDialog('film_pack', false, 'activated')
      },
      () => {
        if (filmReturn) openFilmPackDialog('film_pack', true, 'emailed')
      },
    )
  }, [])

  return (
    <StrictMode>
      <App />
      <Analytics />
    </StrictMode>
  )
}
