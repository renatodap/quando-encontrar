'use client'

import { GridFrame } from './GridFrame'
import type { Grid } from '@/lib/time'

/** Nine steps of warmth, then a distinct top step reserved for unanimity. */
function heatColor(count: number, total: number): string {
  if (count === 0 || total === 0) return 'var(--heat-0)'
  if (count === total) return 'var(--heat-full)'
  const step = Math.max(1, Math.min(8, Math.ceil((count / total) * 8)))
  return `var(--heat-${step})`
}

export function HeatGrid({
  grid,
  weekMode,
  slotNames,
  total,
  activeSlot,
  onActiveSlot,
}: {
  grid: Grid
  weekMode: boolean
  /** slotKey → the people free then (already narrowed by any name filter). */
  slotNames: Map<number, string[]>
  total: number
  activeSlot: number | null
  onActiveSlot: (key: number | null) => void
}) {
  return (
    <GridFrame
      grid={grid}
      weekMode={weekMode}
      surfaceProps={{
        role: 'grid',
        // Hovering off the grid entirely should clear the readout, but only on
        // devices that hover — on touch, the tap should stick so you can read
        // the names without your finger covering them.
        onPointerLeave: (e) => {
          if (e.pointerType === 'mouse') onActiveSlot(null)
        },
      }}
      renderCell={({ slotKey, row, col }) => {
        const names = slotNames.get(slotKey) ?? []
        const count = names.length
        const active = activeSlot === slotKey
        const unanimous = total > 0 && count === total

        return (
          <button
            type="button"
            data-slot={slotKey}
            data-row={row}
            data-col={col}
            role="gridcell"
            tabIndex={-1}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') onActiveSlot(slotKey)
            }}
            onClick={() => onActiveSlot(active ? null : slotKey)}
            className="relative rounded-[--radius-cell] border transition-transform duration-75"
            style={{
              background: heatColor(count, total),
              borderColor: active ? 'var(--text)' : 'transparent',
              boxShadow: active ? '0 0 0 1px var(--text)' : undefined,
              transform: active ? 'scale(1.06)' : undefined,
              zIndex: active ? 1 : undefined,
            }}
          >
            {/* A quiet dot marks the slots that work for literally everyone, so
                the answer survives being printed, screenshotted, or looked at
                by someone who can't distinguish the top two heat steps. */}
            {unanimous && (
              <span
                className="absolute inset-0 m-auto size-1 rounded-full"
                style={{ background: 'var(--heat-ink-strong)', opacity: 0.85 }}
              />
            )}
          </button>
        )
      }}
    />
  )
}
