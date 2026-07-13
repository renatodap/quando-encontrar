'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { loadRecentEvents, type RecentEvent } from '@/lib/local'
import { locales } from '@/i18n/routing'

const LABEL: Record<string, string> = { 'pt-BR': 'PT', en: 'EN' }

export function Header() {
  const t = useTranslations('Nav')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const [recent, setRecent] = useState<RecentEvent[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => setRecent(loadRecentEvents()), [pathname])

  return (
    <header
      className="sticky top-0 z-20 border-b backdrop-blur-md"
      style={{ borderColor: 'var(--border)', background: 'color-mix(in oklab, var(--surface) 82%, transparent)' }}
    >
      <div className="mx-auto flex h-12 max-w-5xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Mark />
          <span className="hidden sm:inline">{t('brand')}</span>
        </Link>

        <div className="flex-1" />

        {recent.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              onBlur={() => setTimeout(() => setOpen(false), 120)}
              className="rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-[var(--color-sand-200)]/40"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('recent')}
            </button>
            {open && (
              <div
                className="absolute right-0 top-full mt-1 w-64 overflow-hidden rounded-xl border shadow-lg"
                style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
              >
                {recent.map((e) => (
                  <Link
                    key={e.slug}
                    href={`/e/${e.slug}`}
                    className="block truncate px-3 py-2 text-sm transition-colors hover:bg-[var(--color-sand-200)]/40"
                  >
                    {e.title}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        <div
          className="flex overflow-hidden rounded-lg border text-xs font-semibold"
          style={{ borderColor: 'var(--border)' }}
        >
          {locales.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => router.replace(pathname, { locale: l })}
              aria-current={l === locale}
              className="px-2.5 py-1.5 transition-colors"
              style={
                l === locale
                  ? { background: 'var(--color-ember-500)', color: '#fff' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {LABEL[l]}
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}

function Mark() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <rect x="2" y="4" width="20" height="18" rx="4" fill="var(--color-ember-500)" />
      <rect x="6" y="9" width="5" height="4" rx="1.2" fill="#fff" opacity="0.55" />
      <rect x="13" y="9" width="5" height="4" rx="1.2" fill="#fff" opacity="0.85" />
      <rect x="6" y="15" width="5" height="4" rx="1.2" fill="#fff" opacity="0.85" />
      <rect x="13" y="15" width="5" height="4" rx="1.2" fill="#fff" opacity="0.35" />
      <path d="M7 2v3M17 2v3" stroke="var(--color-ember-700)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
