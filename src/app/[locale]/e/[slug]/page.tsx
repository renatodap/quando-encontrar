import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { getEvent } from '@/app/actions'
import { EventView } from '@/components/EventView'
import { anchorWeekStart } from '@/lib/time'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getEvent(slug)
  return { title: payload ? payload.event.title : undefined }
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  setRequestLocale(locale)

  const payload = await getEvent(slug)
  if (!payload) notFound()

  // Resolved on the server and passed down so the client renders the same week
  // the server did — otherwise a page loaded seconds before midnight would
  // hydrate against a different anchor and mismatch.
  const anchor = anchorWeekStart(payload.event.timezone)

  return <EventView initial={payload} anchor={anchor} />
}
