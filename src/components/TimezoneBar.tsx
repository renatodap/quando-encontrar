'use client'

import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { allTimezones, timezoneLabel } from '@/lib/time'

export function TimezoneBar({
  viewerTz,
  eventTz,
  onChange,
  weekMode,
}: {
  viewerTz: string
  eventTz: string
  onChange: (tz: string) => void
  weekMode: boolean
}) {
  const t = useTranslations('Event')
  const locale = useLocale()
  const zones = useMemo(() => allTimezones(), [])

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
      <label className="flex min-w-0 items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
        <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6.25" />
          <path d="M8 4.5V8l2.25 1.5" strokeLinecap="round" />
        </svg>
        <span className="whitespace-nowrap">{t('timesShownIn')}</span>
        <select
          value={viewerTz}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 cursor-pointer truncate rounded-md border-0 bg-transparent py-0.5 pl-1 pr-0 font-semibold outline-none"
          style={{ color: 'var(--text)' }}
        >
          {zones.map((tz) => (
            <option key={tz} value={tz}>
              {tz.replace(/_/g, ' ')} · {timezoneLabel(tz, locale)}
            </option>
          ))}
        </select>
      </label>

      {/* A recurring "Monday 09:00" only means something relative to a zone, so
          say which one — and say it even when it matches yours, because the
          person you forward this link to may be somewhere else. */}
      {weekMode && (
        <span
          className="rounded-md px-1.5 py-0.5 font-medium"
          style={{
            background: 'color-mix(in oklab, var(--color-ember-500) 10%, transparent)',
            color: 'var(--color-ember-700)',
          }}
        >
          {t('eventAnchoredTo')}: {eventTz.replace(/_/g, ' ')}
        </span>
      )}
    </div>
  )
}
