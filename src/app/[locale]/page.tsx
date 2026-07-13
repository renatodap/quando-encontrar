import { getTranslations, setRequestLocale } from 'next-intl/server'
import { CreateEventForm } from '@/components/CreateEventForm'

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('Home')

  return (
    <div className="mx-auto max-w-xl px-4 pb-12 pt-5 sm:pt-8">
      <div className="rise mb-4">
        <h1 className="text-balance text-2xl font-bold leading-[1.15] tracking-tight sm:text-[1.75rem]">
          {t('headline')}
        </h1>
        <p className="mt-1 text-pretty text-sm" style={{ color: 'var(--text-muted)' }}>
          {t('sub')}
        </p>
      </div>

      <div
        className="rise rounded-2xl border p-4 shadow-sm sm:p-5"
        style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
      >
        <CreateEventForm />
      </div>
    </div>
  )
}
