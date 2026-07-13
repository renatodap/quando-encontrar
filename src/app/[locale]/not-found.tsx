import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'

export default async function NotFound() {
  const t = await getTranslations('Event')

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 pt-24 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{t('notFound')}</h1>
      <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
        {t('notFoundHint')}
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl px-5 py-3 text-sm font-semibold text-white"
        style={{ background: 'var(--color-ember-500)' }}
      >
        {t('createOne')}
      </Link>
    </div>
  )
}
