import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'

export type SelectOption = { value: string; label: string }

let openSelects = 0
let selectGeneration = 0

/** True while a listbox is open, or just dismissed, so the parent dialog stays open. */
export function selectIsOpen(): boolean {
  return openSelects > 0
}

function holdSelectOpen(): void {
  selectGeneration += 1
  openSelects = 1
}

function releaseSelectOpen(generation: number): void {
  if (generation === selectGeneration) openSelects = 0
}

type PanelBox = { top: number; left: number; width: number; maxHeight: number; up: boolean }

/**
 * Custom single-choice listbox. The empty value is the optional unanswered state.
 * The panel is portalled so a scrolling dialog cannot clip it.
 */
export function Select({
  labelId,
  value,
  placeholder,
  clearLabel,
  options,
  onChange,
}: {
  labelId: string
  value: string
  placeholder: string
  clearLabel: string
  options: SelectOption[]
  onChange: (value: string) => void
}) {
  const listId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const typeahead = useRef({ text: '', timer: 0 })
  const dismissTimer = useRef(0)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [box, setBox] = useState<PanelBox | null>(null)
  const rows = [{ value: '', label: clearLabel }, ...options]
  const selected = rows.find((row) => row.value === value)
  const shown = value ? (selected?.label ?? placeholder) : placeholder

  const close = (restoreFocus: boolean) => {
    // The click that dismissed the panel must not also close the survey underneath.
    holdSelectOpen()
    const generation = selectGeneration
    window.clearTimeout(dismissTimer.current)
    dismissTimer.current = window.setTimeout(() => {
      releaseSelectOpen(generation)
    }, 300)
    setOpen(false)
    setBox(null)
    if (restoreFocus) triggerRef.current?.focus()
  }

  const choose = (next: string) => {
    onChange(next)
    close(true)
  }

  const place = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 6
    const margin = 8
    const below = window.innerHeight - rect.bottom - gap - margin
    const above = rect.top - gap - margin
    const up = below < 168 && above > below
    const maxHeight = Math.max(132, Math.min(280, up ? above : below))
    const width = Math.min(rect.width, window.innerWidth - margin * 2)
    const left = Math.min(Math.max(margin, rect.left), window.innerWidth - margin - width)
    const panelHeight = listRef.current?.offsetHeight || maxHeight
    const top = up ? Math.max(margin, rect.top - gap - Math.min(panelHeight, maxHeight)) : rect.bottom + gap
    setBox((prev) => {
      if (prev && prev.top === top && prev.left === left && prev.width === width && prev.maxHeight === maxHeight && prev.up === up) return prev
      return { top, left, width, maxHeight, up }
    })
  }

  useLayoutEffect(() => {
    if (!open) return
    place()
  }, [open, box])

  useEffect(() => {
    if (!open) return
    window.clearTimeout(dismissTimer.current)
    holdSelectOpen()

    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return
      close(false)
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      close(true)
    }
    const onReposition = () => place()
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
    }
  }, [open])

  useEffect(() => {
    if (!open || !box) return
    listRef.current?.focus()
  }, [open, box])

  useEffect(() => {
    if (!open) return
    const option = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)
    option?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const move = (index: number) => {
    const last = rows.length - 1
    setActive(Math.max(0, Math.min(last, index)))
  }

  const typeTo = (key: string) => {
    const state = typeahead.current
    window.clearTimeout(state.timer)
    state.text = `${state.text}${key}`.toLocaleLowerCase()
    state.timer = window.setTimeout(() => {
      state.text = ''
    }, 500)
    const match = rows.findIndex((row) => row.label.toLocaleLowerCase().startsWith(state.text))
    if (match >= 0) move(match)
  }

  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setActive(Math.max(0, rows.findIndex((row) => row.value === value)))
      setOpen(true)
    }
  }

  const onListKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(active + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(active - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      move(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      move(rows.length - 1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const row = rows[active]
      if (row) choose(row.value)
    } else if (event.key === 'Tab') {
      close(false)
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      typeTo(event.key)
    }
  }

  return (
    <div className="select">
      <button
        ref={triggerRef}
        type="button"
        className={value ? 'select__trigger' : 'select__trigger select__trigger--empty'}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={labelId}
        onClick={() => {
          if (open) close(true)
          else {
            setActive(Math.max(0, rows.findIndex((row) => row.value === value)))
            setOpen(true)
          }
        }}
        onKeyDown={onTriggerKey}
      >
        <span className="select__value">{shown}</span>
        <svg className="select__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && box && createPortal(
        <div
          ref={listRef}
          id={listId}
          className={box.up ? 'select__panel select__panel--up' : 'select__panel'}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={`${listId}-${active}`}
          style={{ top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }}
          onKeyDown={onListKey}
        >
          {rows.map((row, index) => {
            const isSelected = row.value === value
            const isActive = index === active
            return (
              <div
                key={row.value || 'clear'}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                className={[
                  'select__option',
                  isSelected ? 'select__option--selected' : '',
                  isActive ? 'select__option--active' : '',
                  row.value ? '' : 'select__option--clear',
                ].filter(Boolean).join(' ')}
                onPointerEnter={() => setActive(index)}
                onClick={() => choose(row.value)}
              >
                <span className="select__option-label">{row.label}</span>
                {isSelected && (
                  <svg className="select__check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5 9.5 17 19 7" />
                  </svg>
                )}
              </div>
            )
          })}
        </div>,
        document.body,
      )}
    </div>
  )
}
