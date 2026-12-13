import type { Lang } from '../site/i18n'
import { UI_TEXT_ES } from './uiText.es'

/**
 * Short editor labels that live next to the code that uses them (slider names, layout names,
 * tooltips). The English text is the key; the Spanish table maps it to its own wording.
 * A missing entry falls back to the English text, so nothing ever renders empty.
 */
export type UiTextTable = Readonly<Record<string, string>>

export function translateUi(lang: Lang, text: string): string {
  return lang === 'es' ? (UI_TEXT_ES[text] ?? text) : text
}
