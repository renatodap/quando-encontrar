'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { formatRun, mergeRuns, peakSlots } from '@/lib/ranges'
import type { Slot } from '@/lib/time'

/**
 * The answer, stated in words.
 *
 * The heatmap shows it, but a grid still asks the reader to squint at colours
 * and work out what the darkest band means. This says it outright — and it is
 * the thing people actually paste back into the group chat.
 */
export function BestTimes({
  slots,
  slotNames,
  total,
  viewerTz,
  locale,
  slotMinutes,
  weekMode,
}: {
  slots: Slot[]
  slotNames: Map<number, string[]>
  total: number
  viewerTz: string
  locale: string
  slotMinutes: number
  weekMode: boolean
}) {
  const t = useTranslations('Event')
  const [copied, setCopied] = useState<number | null>(null)

  const { peak, keys } = peakSlots(slotNames)
  if (peak === 0) return null

  const runs = mergeRuns(slots, keys, slotMinutes)
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, 6)

  const unanimous = peak === total

  const copy = async (text: string, i: number) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(i)
      setTimeout(() => setCopied(null), 1600)
    } catch {}
  }

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-sm font-bold tracking-tight">{t('bestTimes')}</h2>
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{
            background: unanimous
              ? 'var(--heat-full)'
              : 'color-mix(in oklab, var(--color-ember-500) 14%, transparent)',
            color: unanimous ? 'var(--heat-ink-strong)' : 'var(--color-ember-700)',
          }}
        >
          {unanimous ? t('everyone') : t('available', { count: peak, total })}
        </span>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {runs.map((run, i) => {
          const label = formatRun(run, viewerTz, locale, weekMode)
          return (
            <li key={run.start}>
              <button
                type="button"
                onClick={() => copy(label, i)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--surface-raised)',
                }}
              >
                <span className="truncate text-sm font-semibold first-letter:uppercase">{label}</span>
                <span className="shrink-0 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  {copied === i ? t('copied') : t('copySlot')}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
