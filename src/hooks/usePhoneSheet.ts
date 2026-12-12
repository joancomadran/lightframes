import { createContext, useContext } from 'react'

/**
 * Set on phones only: the tool sheet's head, where a panel puts its section tabs.
 * Null on larger screens, where every section stays stacked in the sidebar.
 */
export const SheetTabsContext = createContext<{ slot: HTMLElement | null } | null>(null)

/** True inside the phone tool sheet. */
export function usePhoneSheet(): boolean {
  return useContext(SheetTabsContext) !== null
}
