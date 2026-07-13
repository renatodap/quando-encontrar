import { NextResponse } from 'next/server'
import { saveAvailability } from '@/app/actions'

export const dynamic = 'force-dynamic'

/**
 * Last-gasp save for a tab that closes mid-debounce. sendBeacon can't call a
 * server action, so it gets a plain endpoint.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  let body: { token?: string; slots?: number[] }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  if (!body.token || !Array.isArray(body.slots)) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  await saveAvailability({ slug, token: body.token, slots: body.slots })
  return NextResponse.json({ ok: true })
}
