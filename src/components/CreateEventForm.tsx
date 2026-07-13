'use client'

import { useMemo, useState, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { createEvent } from '@/app/actions'
import { MonthPicker } from './MonthPicker'
import {
  allTimezones,
  browserTimezone,
  formatMinute,
  timezoneLabel,
  type DateStr,
} from '@/lib/time'
import { rememberEvent } from '@/lib/local'

const SLOT_SIZES = [15, 30, 60] as const

export function CreateEventForm() {
  const t = useTranslations('Home')
  const tw = useTranslations('Weekdays')
  const te = useTranslations('Errors')
  const locale = useLocale()
  const router = useRouter()

  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<'dates' | 'week'>('dates')
  const [dates, setDates] = useState<Set<DateStr>>(new Set())
  const [weekdays, setWeekdays] = useState<Set<number>>(new Set())
  const [startMinute, setStartMinute] = useState(9 * 60)
  const [endMinute, setEndMinute] = useState(18 * 60)
  const [slotMinutes, setSlotMinutes] = useState(30)
  const [timezone, setTimezone] = useState(() => browserTimezone())
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const timezones = useMemo(() => allTimezones(), [])
  const weekdayNames = tw('long').split(',')

  // 00:00 through 23:30, plus a 24:00 end so "until midnight" is expressible.
  const startOptions = useMemo(
    () => Array.from({ length: 48 }, (_, i) => i * 30),
    [],
  )
  const endOptions = useMemo(
    () => Array.from({ length: 48 }, (_, i) => (i + 1) * 30),
    [],
  )

  const count = mode === 'dates' ? dates.size : weekdays.size
  const canSubmit = title.trim().length > 0 && count > 0 && startMinute < endMinute

  const submit = () => {
    setError(null)
    startTransition(async () => {
      const result = await createEvent({
        title,
        mode,
        timezone,
        startMinute,
        endMinute,
        slotMinutes,
        dates: [...dates],
        weekdays: [...weekdays],
      })
      if ('error' in result && result.error) {
        setError(te(result.error))
        return
      }
      if ('slug' in result && result.slug) {
        rememberEvent(result.slug, title.trim())
        router.push(`/e/${result.slug}`)
      }
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit && !pending) submit()
      }}
      className="space-y-4"
    >
      <Field label={t('eventName')}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('eventNamePlaceholder')}
          maxLength={120}
          autoFocus
          className="w-full rounded-xl border px-3 py-2 text-base outline-none transition-colors placeholder:opacity-50 focus:border-[var(--color-ember-500)]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
        />
      </Field>

      <Field label={t('whatDays')}>
        <div className="grid grid-cols-2 gap-2">
          <ModeCard
            active={mode === 'dates'}
            onClick={() => setMode('dates')}
            title={t('specificDates')}
            hint={t('specificDatesHint')}
          />
          <ModeCard
            active={mode === 'week'}
            onClick={() => setMode('week')}
            title={t('daysOfWeek')}
            hint={t('daysOfWeekHint')}
          />
        </div>

        <div className="mt-2">
          {mode === 'dates' ? (
            <>
              <p className="mb-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('pickDates')}
              </p>
              <MonthPicker timezone={timezone} selected={dates} onChange={setDates} />
            </>
          ) : (
            <>
              <p className="mb-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('pickWeekdays')}
              </p>
              <div className="grid grid-cols-7 gap-1">
                {weekdayNames.map((name, i) => {
                  const on = weekdays.has(i)
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setWeekdays((prev) => {
                          const next = new Set(prev)
                          if (next.has(i)) next.delete(i)
                          else next.add(i)
                          return next
                        })
                      }
                      className="h-11 rounded-lg border text-xs font-semibold capitalize transition-colors"
                      style={{
                        background: on ? 'var(--color-ember-500)' : 'var(--surface-raised)',
                        color: on ? '#fff' : 'var(--text)',
                        borderColor: on ? 'var(--color-ember-500)' : 'var(--border)',
                      }}
                    >
                      {tw('short').split(',')[i]}
                      <span className="sr-only">{name}</span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('selectedCount', { count })}
          </span>
          {count > 0 && (
            <button
              type="button"
              onClick={() => (mode === 'dates' ? setDates(new Set()) : setWeekdays(new Set()))}
              className="text-xs font-medium underline underline-offset-2"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('clearAll')}
            </button>
          )}
        </div>
      </Field>

      <Field label={t('between')}>
        <div className="flex items-center gap-2">
          <Select
            value={startMinute}
            onChange={(v) => {
              setStartMinute(v)
              if (v >= endMinute) setEndMinute(Math.min(1440, v + 60))
            }}
            options={startOptions.map((m) => ({ value: m, label: formatMinute(m, locale) }))}
          />
          <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {t('to')}
          </span>
          <Select
            value={endMinute}
            onChange={setEndMinute}
            options={endOptions
              .filter((m) => m > startMinute)
              .map((m) => ({
                value: m,
                label: m === 1440 ? formatMinute(0, locale) : formatMinute(m, locale),
              }))}
          />
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('granularity')}>
          <div
            className="flex overflow-hidden rounded-xl border"
            style={{ borderColor: 'var(--border)' }}
          >
            {SLOT_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSlotMinutes(size)}
                aria-pressed={slotMinutes === size}
                className="flex-1 py-2 text-sm font-medium transition-colors"
                style={
                  slotMinutes === size
                    ? { background: 'var(--color-ember-500)', color: '#fff' }
                    : { background: 'var(--surface-raised)', color: 'var(--text-muted)' }
                }
              >
                {t(size === 15 ? 'min15' : size === 30 ? 'min30' : 'min60')}
              </button>
            ))}
          </div>
        </Field>

        <Field label={t('timezone')}>
          <div className="relative">
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full appearance-none rounded-xl border px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--color-ember-500)]"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, ' ')} · {timezoneLabel(tz, locale)}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </Field>
      </div>

      {mode === 'week' && (
        <p
          className="rounded-xl border px-3 py-2 text-xs leading-snug"
          style={{
            borderColor: 'var(--border)',
            background: 'var(--surface-raised)',
            color: 'var(--text-muted)',
          }}
        >
          {t('recurringNote', { tz: timezone.replace(/_/g, ' ') })}
        </p>
      )}

      {error && (
        <p className="text-sm font-medium" style={{ color: 'var(--color-ember-700)' }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!canSubmit || pending}
        className="w-full rounded-xl py-3 text-base font-semibold text-white transition-all disabled:cursor-not-allowed disabled:opacity-40"
        style={{ background: 'var(--color-ember-500)' }}
      >
        {pending ? t('creating') : t('create')}
      </button>
    </form>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
    </div>
  )
}

function ModeCard({
  active,
  onClick,
  title,
  hint,
}: {
  active: boolean
  onClick: () => void
  title: string
  hint: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="rounded-xl border px-3 py-2 text-left transition-colors"
      style={{
        borderColor: active ? 'var(--color-ember-500)' : 'var(--border)',
        background: active
          ? 'color-mix(in oklab, var(--color-ember-500) 8%, var(--surface-raised))'
          : 'var(--surface-raised)',
        boxShadow: active ? '0 0 0 1px var(--color-ember-500)' : undefined,
      }}
    >
      <div className="text-sm font-semibold">{title}</div>
      <div className="mt-0.5 text-xs leading-snug" style={{ color: 'var(--text-muted)' }}>
        {hint}
      </div>
    </button>
  )
}

function Select({
  value,
  onChange,
  options,
}: {
  value: number
  onChange: (v: number) => void
  options: { value: number; label: string }[]
}) {
  return (
    <div className="relative flex-1">
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full appearance-none rounded-xl border px-3 py-2 text-sm tabular-nums outline-none transition-colors focus:border-[var(--color-ember-500)]"
        style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Chevron />
    </div>
  )
}

function Chevron() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ color: 'var(--text-muted)' }}
      aria-hidden
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  )
}
