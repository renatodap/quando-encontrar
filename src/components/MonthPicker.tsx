'use client'

import { useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { addDays, formatDate, todayIn, weekdayOf, type DateStr } from '@/lib/time'

/** First cell of the month's calendar block: the Sunday on or before the 1st. */
function gridStart(year: number, month: number): DateStr {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`
  return addDays(first, -weekdayOf(first))
}

export function MonthPicker({
  timezone,
  selected,
  onChange,
}: {
  timezone: string
  selected: Set<DateStr>
  onChange: (next: Set<DateStr>) => void
}) {
  const locale = useLocale()
  const t = useTranslations('Weekdays')
  const today = todayIn(timezone)

  const [cursor, setCursor] = useState(() => {
    const [y, m] = today.split('-').map(Number)
    return { year: y, month: m - 1 }
  })

  const surface = useRef<HTMLDivElement>(null)
  const drag = useRef<{ mode: 'add' | 'remove'; touched: Set<string> } | null>(null)

  const start = gridStart(cursor.year, cursor.month)
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const monthOf = (d: DateStr) => Number(d.split('-')[1]) - 1

  // Trailing all-blank week — a 6th row is only needed for long months.
  const rows = days.some((d, i) => i >= 35 && monthOf(d) === cursor.month) ? 6 : 5

  const apply = (date: DateStr, mode: 'add' | 'remove') => {
    const next = new Set(selected)
    if (mode === 'add') next.add(date)
    else next.delete(date)
    onChange(next)
  }

  const dateUnder = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-date]')
    if (!el || el.dataset.disabled === 'true') return null
    return el.dataset.date as DateStr
  }

  const shift = (n: number) =>
    setCursor(({ year, month }) => {
      const m = month + n
      return { year: year + Math.floor(m / 12), month: ((m % 12) + 12) % 12 }
    })

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <NavButton dir="prev" onClick={() => shift(-1)} />
        <span className="text-sm font-semibold capitalize">
          {formatDate(`${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-01`, locale, {
            month: 'long',
            year: 'numeric',
          })}
        </span>
        <NavButton dir="next" onClick={() => shift(1)} />
      </div>

      <div className="mb-1 grid grid-cols-7 gap-0.5">
        {t('short')
          .split(',')
          .map((d) => (
            <div
              key={d}
              className="text-center text-[11px] font-medium capitalize"
              style={{ color: 'var(--text-muted)' }}
            >
              {d}
            </div>
          ))}
      </div>

      <div
        ref={surface}
        className="paint-surface grid grid-cols-7 gap-0.5"
        onPointerDown={(e) => {
          const date = dateUnder(e.clientX, e.clientY)
          if (!date) return
          e.preventDefault()
          surface.current?.setPointerCapture(e.pointerId)
          const mode = selected.has(date) ? 'remove' : 'add'
          drag.current = { mode, touched: new Set([date]) }
          apply(date, mode)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          // Same reason as the availability grid: the pointer is captured, so
          // only the document can tell us what is actually under the finger.
          const date = dateUnder(e.clientX, e.clientY)
          if (!date || d.touched.has(date)) return
          d.touched.add(date)
          apply(date, d.mode)
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        {days.slice(0, rows * 7).map((date) => {
          const outside = monthOf(date) !== cursor.month
          const past = date < today
          const on = selected.has(date)
          const isToday = date === today

          return (
            <button
              key={date}
              type="button"
              data-date={date}
              data-disabled={past}
              disabled={past}
              aria-pressed={on}
              className="relative h-8 rounded-lg border text-sm font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-25"
              style={{
                background: on ? 'var(--color-ember-500)' : 'var(--surface-raised)',
                color: on ? '#fff' : outside ? 'var(--text-muted)' : 'var(--text)',
                borderColor: on ? 'var(--color-ember-500)' : 'var(--border)',
                opacity: past ? undefined : outside ? 0.5 : 1,
              }}
            >
              {Number(date.split('-')[2])}
              {isToday && !on && (
                <span
                  className="absolute inset-x-0 bottom-1 mx-auto size-1 rounded-full"
                  style={{ background: 'var(--color-ember-500)' }}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function NavButton({ dir, onClick }: { dir: 'prev' | 'next'; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir}
      className="flex size-7 items-center justify-center rounded-lg border transition-colors"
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
