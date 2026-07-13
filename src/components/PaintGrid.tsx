'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { GridFrame } from './GridFrame'
import type { Grid } from '@/lib/time'

type Point = { row: number; col: number }
type Draft = { mode: 'fill' | 'erase'; anchor: Point; current: Point }

/** Auto-scroll the page when a drag reaches the top/bottom of the viewport. */
const EDGE = 72
const MAX_SCROLL_STEP = 14

function cellUnder(x: number, y: number): { key: number; row: number; col: number } | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]')
  if (!el) return null
  return {
    key: Number(el.dataset.slot),
    row: Number(el.dataset.row),
    col: Number(el.dataset.col),
  }
}

export function PaintGrid({
  grid,
  weekMode,
  selected,
  onChange,
}: {
  grid: Grid
  weekMode: boolean
  selected: Set<number>
  onChange: (next: Set<number>) => void
}) {
  const surface = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [focus, setFocus] = useState<Point>({ row: 0, col: 0 })

  // Kept in a ref as well so the pointer handlers, which are attached once, can
  // read the live draft without being re-created on every mouse move.
  const draftRef = useRef<Draft | null>(null)
  draftRef.current = draft

  /** Every slot inside the rectangle spanned by the drag. */
  const draftKeys = useCallback(
    (d: Draft) => {
      const keys = new Set<number>()
      const r0 = Math.min(d.anchor.row, d.current.row)
      const r1 = Math.max(d.anchor.row, d.current.row)
      const c0 = Math.min(d.anchor.col, d.current.col)
      const c1 = Math.max(d.anchor.col, d.current.col)
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const slot = grid.cells[r]?.[c]
          if (slot) keys.add(slot.key)
        }
      }
      return keys
    },
    [grid],
  )

  // What the user should see *right now*, including the in-flight drag.
  const preview = new Set(selected)
  if (draft) {
    const keys = draftKeys(draft)
    for (const k of keys) {
      if (draft.mode === 'fill') preview.add(k)
      else preview.delete(k)
    }
  }

  const commit = useCallback(() => {
    const d = draftRef.current
    if (!d) return
    const next = new Set(selected)
    for (const k of draftKeys(d)) {
      if (d.mode === 'fill') next.add(k)
      else next.delete(k)
    }
    setDraft(null)
    onChange(next)
  }, [selected, draftKeys, onChange])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const hit = cellUnder(e.clientX, e.clientY)
    if (!hit) return
    e.preventDefault()

    // Whether a drag paints or erases is decided by the cell you started on —
    // start on a filled cell and you're erasing, start on an empty one and
    // you're filling. This is the one interaction people already know from
    // When2Meet, and it means a mistake is undone by dragging back over it.
    const mode = selected.has(hit.key) ? 'erase' : 'fill'
    const point = { row: hit.row, col: hit.col }

    surface.current?.setPointerCapture(e.pointerId)
    setFocus(point)
    setDraft({ mode, anchor: point, current: point })
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draftRef.current) return
    e.preventDefault()

    // This lookup is the whole trick. Once a pointer is captured — and touch
    // pointers are *implicitly* captured to the element they started on —
    // every subsequent event reports that original element as its target, no
    // matter where the finger has actually travelled. Asking the document what
    // is under the coordinates is the only way to know which cell we're over,
    // and skipping it is why so many When2Meet clones only paint one cell on a
    // phone.
    const hit = cellUnder(e.clientX, e.clientY)
    if (!hit) return

    setDraft((d) =>
      d && (d.current.row !== hit.row || d.current.col !== hit.col)
        ? { ...d, current: { row: hit.row, col: hit.col } }
        : d,
    )
  }

  // Auto-scroll while dragging past the top or bottom of the viewport. Because
  // the surface sets touch-action: none, the browser will not do this for us.
  useEffect(() => {
    if (!draft) return
    let frame = 0
    let y = 0

    const track = (e: PointerEvent) => {
      y = e.clientY
    }
    window.addEventListener('pointermove', track)

    const step = () => {
      const top = y - EDGE
      const bottom = y - (window.innerHeight - EDGE)
      let dy = 0
      if (top < 0) dy = Math.max(-MAX_SCROLL_STEP, top / 4)
      else if (bottom > 0) dy = Math.min(MAX_SCROLL_STEP, bottom / 4)
      if (dy) window.scrollBy(0, dy)
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)

    return () => {
      window.removeEventListener('pointermove', track)
      cancelAnimationFrame(frame)
    }
  }, [draft])

  const move = (dr: number, dc: number) => {
    const row = Math.max(0, Math.min(grid.rows.length - 1, focus.row + dr))
    const col = Math.max(0, Math.min(grid.columns.length - 1, focus.col + dc))
    setFocus({ row, col })
    surface.current
      ?.querySelector<HTMLElement>(`[data-row="${row}"][data-col="${col}"]`)
      ?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }
    const delta = map[e.key]
    if (delta) {
      e.preventDefault()
      move(delta[0], delta[1])
      return
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      const slot = grid.cells[focus.row]?.[focus.col]
      if (!slot) return
      const next = new Set(selected)
      if (next.has(slot.key)) next.delete(slot.key)
      else next.add(slot.key)
      onChange(next)
    }
  }

  return (
    <GridFrame
      grid={grid}
      weekMode={weekMode}
      surfaceRef={surface}
      surfaceProps={{
        role: 'grid',
        onPointerDown,
        onPointerMove,
        onPointerUp: commit,
        onPointerCancel: commit,
        onKeyDown,
        onLostPointerCapture: commit,
      }}
      renderCell={({ slotKey, row, col }) => {
        const on = preview.has(slotKey)
        const focused = focus.row === row && focus.col === col
        return (
          <button
            type="button"
            data-slot={slotKey}
            data-row={row}
            data-col={col}
            role="gridcell"
            aria-selected={on}
            // Roving tabindex: one stop for the whole grid, arrows move within
            // it. 168 sequential tab stops would be its own kind of hostile.
            tabIndex={focused ? 0 : -1}
            onFocus={() => setFocus({ row, col })}
            className="rounded-[--radius-cell] border outline-none transition-[background-color,border-color] duration-75 focus-visible:ring-2 focus-visible:ring-offset-1"
            style={{
              background: on ? 'var(--heat-full)' : 'var(--heat-0)',
              borderColor: on ? 'var(--heat-full)' : 'var(--border)',
              // @ts-expect-error -- CSS custom property for the focus ring
              '--tw-ring-color': 'var(--color-ember-500)',
              '--tw-ring-offset-color': 'var(--surface)',
            }}
          />
        )
      }}
    />
  )
}
