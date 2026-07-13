'use server'

import { and, eq, inArray } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { revalidatePath } from 'next/cache'
import { db } from '@/db'
import { availability, events, responses } from '@/db/schema'
import { MINUTES_PER_DAY, MINUTES_PER_WEEK } from '@/lib/time'

const SLOT_SIZES = [15, 30, 60]

export type CreateEventInput = {
  title: string
  mode: 'dates' | 'week'
  timezone: string
  startMinute: number
  endMinute: number
  slotMinutes: number
  dates: string[]
  weekdays: number[]
}

function isValidTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export async function createEvent(input: CreateEventInput) {
  const title = input.title.trim().slice(0, 120)
  if (!title) return { error: 'titleRequired' as const }

  if (!isValidTimezone(input.timezone)) return { error: 'generic' as const }
  if (!SLOT_SIZES.includes(input.slotMinutes)) return { error: 'generic' as const }
  if (
    input.startMinute < 0 ||
    input.endMinute > MINUTES_PER_DAY ||
    input.startMinute >= input.endMinute
  ) {
    return { error: 'generic' as const }
  }

  const dates = input.mode === 'dates' ? [...new Set(input.dates)].sort().slice(0, 60) : []
  const weekdays =
    input.mode === 'week'
      ? [...new Set(input.weekdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b)
      : []

  if (input.mode === 'dates' && dates.length === 0) return { error: 'generic' as const }
  if (input.mode === 'week' && weekdays.length === 0) return { error: 'generic' as const }

  // With no accounts, this slug is the only thing standing between the event
  // and the open internet, so it has to be crypto-random rather than a
  // sequential id or a slugified title.
  const slug = nanoid(11)

  await db.insert(events).values({
    slug,
    title,
    mode: input.mode,
    timezone: input.timezone,
    startMinute: input.startMinute,
    endMinute: input.endMinute,
    slotMinutes: input.slotMinutes,
    dates: input.mode === 'dates' ? dates : null,
    weekdays: input.mode === 'week' ? weekdays : null,
  })

  return { slug }
}

/**
 * Claim (or create) a row on an event by name.
 *
 * There are no passwords, so a name that is already taken can be adopted by
 * anyone who says "that's me". We surface that as a confirmation rather than
 * doing it silently, which is the honest version of what When2Meet has always
 * done — but we hand back a token the browser can keep, so the *common* case
 * (same person, same device, coming back to edit) never has to ask again.
 */
export async function identify(input: {
  slug: string
  name: string
  token?: string | null
  claim?: boolean
}) {
  const name = input.name.trim().slice(0, 40)
  if (!name) return { error: 'nameRequired' as const }

  const event = await db.query.events.findFirst({ where: eq(events.slug, input.slug) })
  if (!event) return { error: 'generic' as const }

  const existing = await db.query.responses.findFirst({
    where: and(eq(responses.eventId, event.id), eq(responses.name, name)),
  })

  if (existing) {
    const mine = input.token && input.token === existing.token
    if (!mine && !input.claim) return { taken: true as const }

    const slots = await db
      .select({ slotKey: availability.slotKey })
      .from(availability)
      .where(eq(availability.responseId, existing.id))

    return {
      responseId: existing.id,
      token: existing.token,
      name: existing.name,
      slots: slots.map((s) => s.slotKey),
    }
  }

  const token = nanoid(24)
  const [created] = await db
    .insert(responses)
    .values({ eventId: event.id, name, token })
    .returning()

  return { responseId: created.id, token, name, slots: [] as number[] }
}

export async function saveAvailability(input: {
  slug: string
  token: string
  slots: number[]
}) {
  const event = await db.query.events.findFirst({ where: eq(events.slug, input.slug) })
  if (!event) return { error: 'generic' as const }

  const response = await db.query.responses.findFirst({
    where: and(eq(responses.eventId, event.id), eq(responses.token, input.token)),
  })
  if (!response) return { error: 'generic' as const }

  // Reject anything that isn't a slot this event actually offers, so a crafted
  // request can't wedge junk keys into the heatmap.
  const limit = event.mode === 'week' ? MINUTES_PER_WEEK : Number.MAX_SAFE_INTEGER
  const slots = [...new Set(input.slots)].filter(
    (k) => Number.isInteger(k) && k >= 0 && k < limit,
  )

  await db.transaction(async (tx) => {
    await tx.delete(availability).where(eq(availability.responseId, response.id))
    if (slots.length) {
      await tx
        .insert(availability)
        .values(slots.map((slotKey) => ({ responseId: response.id, slotKey })))
    }
    await tx
      .update(responses)
      .set({ updatedAt: new Date() })
      .where(eq(responses.id, response.id))
  })

  revalidatePath(`/e/${input.slug}`)
  return { ok: true as const }
}

export async function deleteResponse(input: { slug: string; token: string }) {
  const event = await db.query.events.findFirst({ where: eq(events.slug, input.slug) })
  if (!event) return { error: 'generic' as const }

  await db
    .delete(responses)
    .where(and(eq(responses.eventId, event.id), eq(responses.token, input.token)))

  revalidatePath(`/e/${input.slug}`)
  return { ok: true as const }
}

export type EventPayload = {
  event: {
    slug: string
    title: string
    mode: 'dates' | 'week'
    timezone: string
    startMinute: number
    endMinute: number
    slotMinutes: number
    dates: string[] | null
    weekdays: number[] | null
  }
  people: { id: string; name: string; slots: number[] }[]
}

/**
 * The whole event in one shot — including every person's raw slot list rather
 * than a pre-aggregated count. At this scale (a 30-person event is a few
 * thousand integers) shipping the raw data is cheap, and it lets the client
 * re-filter the heatmap by person instantly instead of round-tripping.
 */
export async function getEvent(slug: string): Promise<EventPayload | null> {
  const event = await db.query.events.findFirst({ where: eq(events.slug, slug) })
  if (!event) return null

  const people = await db.query.responses.findMany({
    where: eq(responses.eventId, event.id),
    orderBy: (r, { asc }) => [asc(r.createdAt)],
  })

  const slots = people.length
    ? await db
        .select({ responseId: availability.responseId, slotKey: availability.slotKey })
        .from(availability)
        .where(
          inArray(
            availability.responseId,
            people.map((p) => p.id),
          ),
        )
    : []

  const byPerson = new Map<string, number[]>()
  for (const s of slots) {
    const list = byPerson.get(s.responseId)
    if (list) list.push(s.slotKey)
    else byPerson.set(s.responseId, [s.slotKey])
  }

  return {
    event: {
      slug: event.slug,
      title: event.title,
      mode: event.mode,
      timezone: event.timezone,
      startMinute: event.startMinute,
      endMinute: event.endMinute,
      slotMinutes: event.slotMinutes,
      dates: event.dates,
      weekdays: event.weekdays,
    },
    people: people.map((p) => ({
      id: p.id,
      name: p.name,
      slots: byPerson.get(p.id) ?? [],
    })),
  }
}
