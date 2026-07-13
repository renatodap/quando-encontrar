import { NextResponse } from 'next/server'
import { getEvent } from '@/app/actions'

export const dynamic = 'force-dynamic'

/** Polled by the event page so the heatmap fills in while you watch. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const payload = await getEvent(slug)
  if (!payload) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
