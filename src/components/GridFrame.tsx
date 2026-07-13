'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { formatDate, formatMinute, type Grid } from '@/lib/time'

/**
 * How many day-columns fit before the cells get too small to hit with a thumb.
 *
 * We page the columns rather than letting the grid scroll sideways. A
 * horizontally scrollable paint surface is a trap: the grid must claim every
 * touch gesture (touch-action: none) for painting to survive on iOS, which
 * leaves no gesture to scroll it with. Paging sidesteps the conflict entirely
 * and keeps cells thumb-sized at every width.
 */
function useMaxColumns() {
  const [max, setMax] = useState(7)

  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth
      if (w < 420) return 3
      if (w < 560) return 4
      if (w < 720) return 5
      if (w < 1024) return 7
      return 10
    }
    const update = () => setMax(compute())
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return max
}

export type GridFrameProps = {
  grid: Grid
  weekMode: boolean
  /** Rendered per cell. `col`/`row` are indices into the *full* grid. */
  renderCell: (args: {
    slotKey: number
    row: number
    col: number
  }) => ReactNode
  /** Attached to the cells container — this is the paint surface. */
  surfaceProps?: React.HTMLAttributes<HTMLDivElement>
  surfaceRef?: React.Ref<HTMLDivElement>
  footer?: ReactNode
}

export function GridFrame({
  grid,
  weekMode,
  renderCell,
  surfaceProps,
  surfaceRef,
  footer,
}: GridFrameProps) {
  const locale = useLocale()
  const t = useTranslations('Weekdays')
  const maxColumns = useMaxColumns()
  const [page, setPage] = useState(0)

  const shortNames = t('short').split(',')

  const pageCount = Math.max(1, Math.ceil(grid.columns.length / maxColumns))
  const safePage = Math.min(page, pageCount - 1)
  const start = safePage * maxColumns
  const visible = grid.columns
    .map((date, i) => ({ date, i }))
    .slice(start, start + maxColumns)

  // A window resize can shrink the page count out from under us.
  useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1)
  }, [page, pageCount])

  const showTimeLabel = (minute: number, i: number) =>
    minute % 60 === 0 || i === 0

  return (
    <div className="select-none">
      {pageCount > 1 && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <PageButton
            dir="prev"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          />
          <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {start + 1}–{Math.min(start + maxColumns, grid.columns.length)} / {grid.columns.length}
          </span>
          <PageButton
            dir="next"
            disabled={safePage >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          />
        </div>
      )}

      <div className="flex">
        {/* Time gutter. Deliberately outside the paint surface so it keeps its
            native touch behaviour — on a phone this is the strip you can drag
            to scroll the page, since the grid itself swallows every gesture. */}
        <div className="w-12 shrink-0 pr-1.5 sm:w-14 sm:pr-2">
          <div className="h-6" />
          {grid.rows.map((minute, i) => (
            <div key={minute} className="relative" style={{ height: 'var(--cell-h)' }}>
              {showTimeLabel(minute, i) && (
                // Sits on the row's top edge, the way a calendar gutter reads.
                // nowrap matters: "9:00 AM" will happily break onto two lines.
                <span
                  className="absolute right-0 -top-[0.4rem] whitespace-nowrap text-[10px] font-medium tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {formatMinute(minute, locale)}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          {/* Column headers */}
          <div
            className="grid h-6"
            style={{
              gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))`,
              gap: 'var(--cell-gap)',
            }}
          >
            {visible.map(({ date }) => {
              const weekday = formatDate(date, locale, { weekday: 'short' })
              return (
                <div
                  key={date}
                  className="flex items-baseline justify-center gap-1 text-center leading-none"
                >
                  <span className="text-[11px] font-semibold capitalize">
                    {weekMode
                      ? shortNames[new Date(`${date}T00:00:00Z`).getUTCDay()]
                      : weekday}
                  </span>
                  {!weekMode && (
                    <span
                      className="text-[10px] tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatDate(date, locale, { day: 'numeric', month: 'numeric' })}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          <div
            ref={surfaceRef}
            {...surfaceProps}
            className={`paint-surface grid ${surfaceProps?.className ?? ''}`}
            style={{
              gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))`,
              gridAutoRows: 'var(--cell-h)',
              gap: 'var(--cell-gap)',
              ...surfaceProps?.style,
            }}
          >
            {grid.rows.map((minute, row) =>
              visible.map(({ i: col }) => {
                const slot = grid.cells[row][col]
                if (!slot) {
                  // The event offers nothing here. This happens legitimately at
                  // the edges when the viewer's timezone shifts the window
                  // across a date boundary.
                  return (
                    <div
                      key={`${row}-${col}`}
                      aria-hidden
                      className="rounded-[--radius-cell] opacity-40"
                      style={{
                        background:
                          'repeating-linear-gradient(-45deg, var(--border) 0 1px, transparent 1px 5px)',
                      }}
                    />
                  )
                }
                return (
                  <div key={`${row}-${col}`} className="contents">
                    {renderCell({ slotKey: slot.key, row, col })}
                  </div>
                )
              }),
            )}
          </div>
        </div>
      </div>

      {footer}
    </div>
  )
}

function PageButton({
  dir,
  disabled,
  onClick,
}: {
  dir: 'prev' | 'next'
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'prev' ? 'Previous days' : 'Next days'}
      className="flex size-8 items-center justify-center rounded-lg border transition-colors disabled:opacity-30"
      style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
    >
      <svg
        viewBox="0 0 16 16"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={dir === 'prev' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
      </svg>
    </button>
  )
}

/** Shared by both grids so the paint layer and the heat layer stay pixel-identical. */
export function useGridRef() {
  return useRef<HTMLDivElement>(null)
}
