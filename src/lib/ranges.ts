import { instantParts, type Slot } from './time'

export type Run = { start: number; end: number; keys: number[] }

/**
 * Collapse a set of individual cells into the contiguous blocks a human would
 * describe out loud — "Tuesday 14:00–15:30", not six separate half-hours.
 */
export function mergeRuns(slots: Slot[], keys: Set<number>, slotMinutes: number): Run[] {
  const step = slotMinutes * 60_000
  const chosen = slots.filter((s) => keys.has(s.key)).sort((a, b) => a.instant - b.instant)

  const runs: Run[] = []
  for (const slot of chosen) {
    const last = runs[runs.length - 1]
    if (last && last.end === slot.instant) {
      last.end = slot.instant + step
      last.keys.push(slot.key)
    } else {
      runs.push({ start: slot.instant, end: slot.instant + step, keys: [slot.key] })
    }
  }
  return runs
}

/** "ter. 14:00 – 15:30" / "Tue 2:00 – 3:30 PM" */
export function formatRun(
  run: Run,
  tz: string,
  locale: string,
  weekMode: boolean,
): string {
  const day = new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    weekday: 'short',
    ...(weekMode ? {} : { day: 'numeric', month: 'short' }),
  }).format(new Date(run.start))

  const time = new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
  })

  return `${day}, ${time.format(new Date(run.start))} – ${time.format(new Date(run.end))}`
}

/** Which slots are the best on offer, and how good is "best" here. */
export function peakSlots(slotNames: Map<number, string[]>) {
  let peak = 0
  for (const names of slotNames.values()) peak = Math.max(peak, names.length)
  const keys = new Set<number>()
  if (peak > 0) {
    for (const [key, names] of slotNames) if (names.length === peak) keys.add(key)
  }
  return { peak, keys }
}

export function formatSlotLabel(
  instant: number,
  slotMinutes: number,
  tz: string,
  locale: string,
  weekMode: boolean,
): string {
  return formatRun(
    { start: instant, end: instant + slotMinutes * 60_000, keys: [] },
    tz,
    locale,
    weekMode,
  )
}

/** Used to keep a run inside one calendar day when we label it. */
export function sameDay(a: number, b: number, tz: string) {
  return instantParts(a, tz).date === instantParts(b, tz).date
}
