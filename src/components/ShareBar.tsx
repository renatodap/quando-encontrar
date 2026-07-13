'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'

export function ShareBar({ slug }: { slug: string }) {
  const t = useTranslations('Event')
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => setUrl(window.location.href.split('?')[0]), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div
      className="rise mt-3 flex items-center gap-2 rounded-xl border p-1.5 pl-3"
      style={{
        borderColor: 'var(--border)',
        background: 'var(--surface-raised)',
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          {t('share')}
        </div>
        <div className="truncate text-sm font-medium" title={url}>
          {url.replace(/^https?:\/\//, '') || ' '}
        </div>
      </div>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-white transition-all active:scale-95"
        style={{
          background: copied ? 'var(--heat-full)' : 'var(--color-ember-500)',
        }}
      >
        {copied ? t('copied') : t('copy')}
      </button>
    </div>
  )
}
