'use client'

import { useTranslations } from 'next-intl'
import { formatSlotLabel } from '@/lib/ranges'
import type { Slot } from '@/lib/time'

/**
 * Who is free at the slot you're pointing at, plus the roster.
 *
 * This is a panel under the grid rather than a tooltip on it: on a phone your
 * finger is already covering the cell you just tapped, and a tooltip would be
 * hidden behind it.
 */
export function SlotReadout({
  activeSlot,
  slots,
  slotNames,
  people,
  viewerTz,
  locale,
  slotMinutes,
  weekMode,
  focusNames,
  onToggleName,
}: {
  activeSlot: number | null
  slots: Slot[]
  slotNames: Map<number, string[]>
  people: { id: string; name: string; slots: number[] }[]
  viewerTz: string
  locale: string
  slotMinutes: number
  weekMode: boolean
  focusNames: Set<string>
  onToggleName: (name: string) => void
}) {
  const t = useTranslations('Event')

  const slot = activeSlot !== null ? slots.find((s) => s.key === activeSlot) : null
  const free = new Set(activeSlot !== null ? (slotNames.get(activeSlot) ?? []) : [])

  return (
    <div className="mt-2">
      <div
        className="min-h-[2.75rem] rounded-xl border px-3 py-2"
        style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
      >
        {slot ? (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold first-letter:uppercase">
                {formatSlotLabel(slot.instant, slotMinutes, viewerTz, locale, weekMode)}
              </span>
              <span className="shrink-0 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {t('available', { count: free.size, total: people.length })}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {people.map((p) => (
                <span
                  key={p.id}
                  className="rounded-md px-1.5 py-0.5 text-xs font-medium"
                  style={
                    free.has(p.name)
                      ? {
                          background: 'color-mix(in oklab, var(--heat-full) 16%, transparent)',
                          color: 'var(--text)',
                        }
                      : {
                          color: 'var(--text-muted)',
                          textDecoration: 'line-through',
                          textDecorationThickness: '1px',
                          opacity: 0.6,
                        }
                  }
                >
                  {p.name}
                </span>
              ))}
            </div>
          </>
        ) : (
          <p className="pt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('hoverHint')}
          </p>
        )}
      </div>

      {people.length > 1 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <span className="mr-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('filterBy')}
          </span>
          {people.map((p) => {
            const on = focusNames.has(p.name)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onToggleName(p.name)}
                aria-pressed={on}
                className="rounded-full border px-2 py-0.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: on ? 'var(--color-ember-500)' : 'var(--border)',
                  background: on ? 'var(--color-ember-500)' : 'transparent',
                  color: on ? '#fff' : 'var(--text-muted)',
                }}
              >
                {p.name}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
