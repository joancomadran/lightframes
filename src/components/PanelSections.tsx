import {
  Children,
  isValidElement,
  useContext,
  useId,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { SheetTabsContext } from '../hooks/usePhoneSheet'

export type SheetTab = {
  id: string
  label: string
  /** Marks a tab whose section has edits. */
  dot?: boolean
  /** A Creator feature: the label gets the Creator gradient. */
  creator?: boolean
}

type SheetTabsProps = {
  /** Accessible name of the tab list. */
  label: string
  tabs: SheetTab[]
  value: string
  onChange: (id: string) => void
  /** Prefix for the tab ids; the panel they control is `${idBase}-panel`. */
  idBase: string
  disabled?: boolean
}

/** A row of tabs in the phone sheet's head. Renders nothing on larger screens. */
export function SheetTabs({ label, tabs, value, onChange, idBase, disabled }: SheetTabsProps) {
  const sheet = useContext(SheetTabsContext)
  if (!sheet?.slot) return null

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    e.stopPropagation()
    const index = tabs.findIndex((tab) => tab.id === value)
    const next = tabs[(index + step + tabs.length) % tabs.length]
    onChange(next.id)
    document.getElementById(`${idBase}-tab-${next.id}`)?.focus()
  }

  return createPortal(
    <div className="sheet-tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => {
        const selected = tab.id === value
        return (
          <button
            key={tab.id}
            id={`${idBase}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idBase}-panel`}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            className={['sheet-tabs__tab', selected && 'sheet-tabs__tab--active'].filter(Boolean).join(' ')}
            onClick={(e) => {
              onChange(tab.id)
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }}
          >
            {tab.creator ? <span className="creator-text">{tab.label}</span> : tab.label}
            {tab.dot && <span className="sheet-tabs__dot" aria-hidden="true" />}
          </button>
        )
      })}
    </div>,
    sheet.slot,
  )
}

type SectionProps = {
  id: string
  /** Tab label on phones. */
  label: string
  dot?: boolean
  /** A Creator feature: its tab label gets the Creator gradient. */
  creator?: boolean
  children: ReactNode
}

/** One part of a tool panel. Stacked on larger screens; a tab of its own on phones. */
export function Section({ children }: SectionProps) {
  return <>{children}</>
}

/** The tab each panel was last left on, so a tool reopens where it was. */
const lastSection = new Map<string, string>()

type SectionsProps = {
  /** Remembers the open tab under this name. */
  name: string
  /** Accessible name of the tab list. */
  label: string
  /** Tab order on phones, by section id, when it differs from the stacked order. */
  order?: string[]
  children: ReactNode
}

/**
 * Splits a tool panel into sections. Larger screens stack them as before. On phones each section
 * becomes a tab in the sheet's head and only the open one shows, so most tools fit without scrolling.
 */
export function Sections({ name, label, order, children }: SectionsProps) {
  const sheet = useContext(SheetTabsContext)
  const idBase = useId()
  const [picked, setPicked] = useState(() => lastSection.get(name))
  if (!sheet) return <>{children}</>

  const sections = Children.toArray(children).filter(
    (child): child is ReactElement<SectionProps> => isValidElement(child) && child.type === Section,
  )
  if (order) {
    const rank = (child: ReactElement<SectionProps>) => {
      const index = order.indexOf(child.props.id)
      return index < 0 ? order.length : index
    }
    sections.sort((a, b) => rank(a) - rank(b))
  }
  const active = sections.find((section) => section.props.id === picked) ?? sections[0]
  if (!active) return null

  return (
    <>
      <SheetTabs
        label={label}
        idBase={idBase}
        value={active.props.id}
        tabs={sections.map(({ props }) => ({ id: props.id, label: props.label, dot: props.dot, creator: props.creator }))}
        onChange={(id) => {
          lastSection.set(name, id)
          setPicked(id)
        }}
      />
      <div
        className="sheet-section"
        role="tabpanel"
        id={`${idBase}-panel`}
        aria-labelledby={`${idBase}-tab-${active.props.id}`}
      >
        {active}
      </div>
    </>
  )
}
