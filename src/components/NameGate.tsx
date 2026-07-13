'use client'

import { useState, useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { identify } from '@/app/actions'

/**
 * The entire sign-in flow. One field, no password, no email, no confirmation
 * step — because the moment you ask a stranger who clicked a link to make an
 * account is the moment half of them close the tab.
 */
export function NameGate({
  slug,
  onIdentified,
}: {
  slug: string
  onIdentified: (r: { name: string; token: string; slots: number[] }) => void
}) {
  const t = useTranslations('Event')
  const te = useTranslations('Errors')

  const [name, setName] = useState('')
  const [taken, setTaken] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const go = (claim: boolean) =>
    start(async () => {
      setError(null)
      const r = await identify({ slug, name, claim })
      if ('error' in r && r.error) return setError(te(r.error))
      if ('taken' in r && r.taken) return setTaken(true)
      if ('token' in r && r.token) onIdentified({ name: r.name, token: r.token, slots: r.slots })
    })

  return (
    <div
      className="rounded-xl border p-5"
      style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
    >
      <label className="mb-2 block text-sm font-semibold">{t('enterName')}</label>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && !pending) go(false)
        }}
        className="flex gap-2"
      >
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setTaken(false)
          }}
          placeholder={t('namePlaceholder')}
          maxLength={40}
          autoComplete="name"
          className="min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-base outline-none transition-colors placeholder:opacity-50 focus:border-[var(--color-ember-500)]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        />
        <button
          type="submit"
          disabled={!name.trim() || pending}
          className="shrink-0 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-40"
          style={{ background: 'var(--color-ember-500)' }}
        >
          {t('continue')}
        </button>
      </form>

      {taken && (
        <div
          className="mt-3 rounded-lg border p-3"
          style={{
            borderColor: 'var(--color-ember-300)',
            background: 'color-mix(in oklab, var(--color-ember-500) 8%, transparent)',
          }}
        >
          <p className="text-sm font-medium">{t('nameTaken')}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => go(true)}
              disabled={pending}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
              style={{ background: 'var(--color-ember-600)' }}
            >
              {t('thatsMe')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTaken(false)
                setName('')
              }}
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              {t('useAnother')}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 text-sm font-medium" style={{ color: 'var(--color-ember-700)' }}>
          {error}
        </p>
      )}
    </div>
  )
}
