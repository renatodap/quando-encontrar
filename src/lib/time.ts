import { TZDate } from '@date-fns/tz'

export const MINUTES_PER_DAY = 1440
export const MINUTES_PER_WEEK = 10080

const pad = (n: number) => String(n).padStart(2, '0')

/** 'YYYY-MM-DD' */
export type DateStr = string

/**
 * A wall-clock reading (a date + a time-of-day) resolved into a real instant in
 * a given zone. `minuteOfDay` may exceed 1440 to mean "spills into the next
 * day"; the date arithmetic normalises it.
 */
export function wallToInstant(date: DateStr, minuteOfDay: number, tz: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const dayOffset = Math.floor(minuteOfDay / MINUTES_PER_DAY)
  const mins = ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  return new TZDate(
    y,
    m - 1,
    d + dayOffset,
    Math.floor(mins / 60),
    mins % 60,
    0,
    tz,
  ).getTime()
}

/** How an instant reads on the wall clock of a given zone. */
export function instantParts(ms: number, tz: string) {
  const d = new TZDate(ms, tz)
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` as DateStr,
    minuteOfDay: d.getHours() * 60 + d.getMinutes(),
    weekday: d.getDay(),
  }
}

export function todayIn(tz: string): DateStr {
  return instantParts(Date.now(), tz).date
}

export function addDays(date: DateStr, n: number): DateStr {
  const [y, m, d] = date.split('-').map(Number)
  // UTC arithmetic is safe here: this is pure calendar math on a date label,
  // with no time-of-day and therefore no DST to fall into.
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

export function weekdayOf(date: DateStr): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/**
 * The Sunday of the current week, in the event's own zone.
 *
 * A recurring "Monday 09:00" has no instant of its own, so to show it to someone
 * in another timezone we have to pin it to a concrete week and ask what that
 * Monday morning actually *is* for them. We use the current week, which is both
 * stable for the duration of a page view and the week a recurring meeting
 * actually means. Anchoring is also what makes the answer DST-correct: the same
 * "Monday 09:00" is a different UTC instant in January than in July, and only a
 * real date can tell us which.
 *
 * Computed on the server and passed down, so client and server agree.
 */
export function anchorWeekStart(tz: string): DateStr {
  const today = todayIn(tz)
  return addDays(today, -weekdayOf(today))
}

// ---------------------------------------------------------------------------
// Slot keys
// ---------------------------------------------------------------------------

export type EventShape = {
  mode: 'dates' | 'week'
  timezone: string
  startMinute: number
  endMinute: number
  slotMinutes: number
  dates: string[] | null
  weekdays: number[] | null
}

/** A candidate cell: what we store (`key`) and where it lands in real time (`instant`). */
export type Slot = { key: number; instant: number }

/**
 * Every slot the event offers, in chronological order.
 *
 * This is the one place the two modes diverge, and after this function nothing
 * downstream needs to care which mode it is looking at — the grid, the heatmap
 * and the timezone conversion all just work on instants.
 */
export function buildSlots(event: EventShape, anchor: DateStr): Slot[] {
  const { timezone: tz, startMinute, endMinute, slotMinutes } = event
  const slots: Slot[] = []

  if (event.mode === 'dates') {
    for (const date of [...(event.dates ?? [])].sort()) {
      for (let m = startMinute; m < endMinute; m += slotMinutes) {
        const instant = wallToInstant(date, m, tz)
        // A specific date + time IS an absolute instant. Store it as one.
        slots.push({ key: Math.floor(instant / 1000), instant })
      }
    }
  } else {
    for (const weekday of [...(event.weekdays ?? [])].sort((a, b) => a - b)) {
      const date = addDays(anchor, weekday)
      for (let m = startMinute; m < endMinute; m += slotMinutes) {
        // Store the *intent* — "Monday, 09:00, São Paulo time" — not a UTC
        // instant, which would be a lie for a recurring event. The instant is
        // derived from the anchor week purely so we can render it.
        const key = (weekday * MINUTES_PER_DAY + m) % MINUTES_PER_WEEK
        slots.push({ key, instant: wallToInstant(date, m, tz) })
      }
    }
  }

  return slots.sort((a, b) => a.instant - b.instant)
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------

export type GridCell = { key: number; instant: number } | null

export type Grid = {
  /** Viewer-local dates, one per column. */
  columns: DateStr[]
  /** Viewer-local minute-of-day, one per row, in visual (chronological) order. */
  rows: number[]
  /** cells[rowIndex][colIndex] — null where the event offers nothing. */
  cells: GridCell[][]
}

/**
 * Re-bucket the event's slots into the *viewer's* local days and times.
 *
 * Columns are the viewer's dates, not the event's. This is deliberate: a 09:00
 * São Paulo event genuinely is the previous night in Los Angeles, and the grid
 * should say so rather than quietly relabelling it. The cost is that edge
 * columns can have gaps, which we render as inert cells.
 *
 * Rows are ordered by first appearance rather than sorted numerically, so a
 * window that crosses midnight reads 22:00, 23:00, 00:00, 01:00 instead of
 * jumping 00:00, 01:00, 22:00, 23:00.
 */
export function buildGrid(slots: Slot[], viewerTz: string): Grid {
  const columns: DateStr[] = []
  const rows: number[] = []
  const byCell = new Map<string, Slot>()

  for (const slot of slots) {
    const { date, minuteOfDay } = instantParts(slot.instant, viewerTz)
    if (!columns.includes(date)) columns.push(date)
    if (!rows.includes(minuteOfDay)) rows.push(minuteOfDay)
    byCell.set(`${date}|${minuteOfDay}`, slot)
  }

  columns.sort()

  const cells = rows.map((minute) =>
    columns.map((date) => byCell.get(`${date}|${minute}`) ?? null),
  )

  return { columns, rows, cells }
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function allTimezones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['UTC']
  }
}

/** "09:30" in pt-BR, "9:30 AM" in en. */
export function formatMinute(minuteOfDay: number, locale: string): string {
  const m = ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const d = new Date(Date.UTC(2000, 0, 1, Math.floor(m / 60), m % 60))
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(d)
}

export function formatDate(
  date: DateStr,
  locale: string,
  opts: Intl.DateTimeFormatOptions,
): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

/** Offset label like "GMT-3" for the timezone chip. */
export function timezoneLabel(tz: string, locale: string): string {
  const part = new Intl.DateTimeFormat(locale, { timeZone: tz, timeZoneName: 'shortOffset' })
    .formatToParts(new Date())
    .find((p) => p.type === 'timeZoneName')
  return part?.value ?? tz
}
