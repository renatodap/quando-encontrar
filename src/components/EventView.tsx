'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { EventPayload } from '@/app/actions'
import { identify, saveAvailability } from '@/app/actions'
import { PaintGrid } from './PaintGrid'
import { HeatGrid } from './HeatGrid'
import { ShareBar } from './ShareBar'
import { NameGate } from './NameGate'
import { BestTimes } from './BestTimes'
import { TimezoneBar } from './TimezoneBar'
import { SlotReadout } from './SlotReadout'
import {
  browserTimezone,
  buildGrid,
  buildSlots,
  type DateStr,
} from '@/lib/time'
import { clearIdentity, loadIdentity, rememberEvent, saveIdentity } from '@/lib/local'

type SaveState = 'idle' | 'saving' | 'saved'

// next.config.ts's basePath only auto-prefixes Next's own router/Link/_next
// internals — raw fetch()/sendBeacon() calls to a root-relative path need to
// prefix themselves manually, or they 404 once this app is mounted under
// /quando-encontrar instead of the domain root.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || ''

export function EventView({
  initial,
  anchor,
}: {
  initial: EventPayload
  anchor: DateStr
}) {
  const t = useTranslations('Event')
  const locale = useLocale()

  const [payload, setPayload] = useState(initial)
  const { event } = payload

  const [viewerTz, setViewerTz] = useState(event.timezone)
  const [identity, setIdentity] = useState<{ name: string; token: string } | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [activeSlot, setActiveSlot] = useState<number | null>(null)
  const [focusNames, setFocusNames] = useState<Set<string>>(new Set())
  // Someone opening a shared link came here to say when they're free, so that's
  // the panel they land on. Starting them on the group heatmap would hide the
  // name field behind a tab on mobile and bury the one thing we need from them.
  const [tab, setTab] = useState<'mine' | 'group'>('mine')

  // The event's zone is the honest default, but almost everyone wants their own
  // — so adopt the browser's after hydration, once we know what it is.
  useEffect(() => {
    setViewerTz(browserTimezone())
  }, [])

  useEffect(() => {
    rememberEvent(event.slug, event.title)
  }, [event.slug, event.title])

  // Restore who you were last time, without ever having asked you to sign up.
  useEffect(() => {
    const saved = loadIdentity(event.slug)
    if (!saved) return
    identify({ slug: event.slug, name: saved.name, token: saved.token }).then((r) => {
      if ('token' in r && r.token) {
        setIdentity({ name: r.name, token: r.token })
        setSelected(new Set(r.slots))
        setTab('mine')
      }
    })
  }, [event.slug])

  const slots = useMemo(() => buildSlots(event, anchor), [event, anchor])
  const grid = useMemo(() => buildGrid(slots, viewerTz), [slots, viewerTz])

  // ---------------------------------------------------------------------------
  // Live heatmap
  // ---------------------------------------------------------------------------

  // Everyone's slots, but with our own row swapped for whatever is on screen
  // right now, so the group grid reacts to your painting before the save lands.
  const people = useMemo(() => {
    if (!identity) return payload.people
    const mine = payload.people.find((p) => p.name === identity.name)
    if (!mine) {
      return [...payload.people, { id: 'me', name: identity.name, slots: [...selected] }]
    }
    return payload.people.map((p) =>
      p.id === mine.id ? { ...p, slots: [...selected] } : p,
    )
  }, [payload.people, identity, selected])

  const shown = focusNames.size > 0 ? people.filter((p) => focusNames.has(p.name)) : people

  const slotNames = useMemo(() => {
    const map = new Map<number, string[]>()
    for (const person of shown) {
      for (const key of person.slots) {
        const list = map.get(key)
        if (list) list.push(person.name)
        else map.set(key, [person.name])
      }
    }
    return map
  }, [shown])

  // Poll for other people's answers. Cheap enough at this size that a websocket
  // would be more moving parts than the problem deserves.
  useEffect(() => {
    let alive = true
    const tick = async () => {
      if (document.hidden) return
      try {
        const res = await fetch(`${BASE_PATH}/api/e/${event.slug}`, { cache: 'no-store' })
        if (!res.ok || !alive) return
        setPayload(await res.json())
      } catch {
        /* offline; the next tick will catch up */
      }
    }
    const id = setInterval(tick, 5000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [event.slug])

  // ---------------------------------------------------------------------------
  // Autosave
  // ---------------------------------------------------------------------------

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dirty = useRef(false)

  const onPaint = useCallback(
    (next: Set<number>) => {
      setSelected(next)
      if (!identity) return

      dirty.current = true
      setSaveState('saving')
      if (timer.current) clearTimeout(timer.current)

      // No save button: a scheduling poll is a 20-second interaction and asking
      // someone to remember to press "submit" at the end of it is how you lose
      // their answer entirely.
      timer.current = setTimeout(async () => {
        await saveAvailability({
          slug: event.slug,
          token: identity.token,
          slots: [...next],
        })
        dirty.current = false
        setSaveState('saved')
      }, 600)
    },
    [identity, event.slug],
  )

  // A tab closed mid-debounce would otherwise drop the last stroke.
  useEffect(() => {
    const flush = () => {
      if (!dirty.current || !identity) return
      navigator.sendBeacon?.(
        `${BASE_PATH}/api/e/${event.slug}/beacon`,
        new Blob(
          [JSON.stringify({ token: identity.token, slots: [...selected] })],
          { type: 'application/json' },
        ),
      )
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [identity, selected, event.slug])

  const onIdentified = (next: { name: string; token: string; slots: number[] }) => {
    saveIdentity(event.slug, { name: next.name, token: next.token })
    setIdentity({ name: next.name, token: next.token })
    setSelected(new Set(next.slots))
    setTab('mine')
  }

  const signOut = () => {
    clearIdentity(event.slug)
    setIdentity(null)
    setSelected(new Set())
    setTab('mine')
  }

  const total = shown.length
  const weekMode = event.mode === 'week'

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-4 sm:pt-6">
      <div className="rise">
        <h1 className="text-balance text-xl font-bold tracking-tight sm:text-2xl">
          {event.title}
        </h1>
        <TimezoneBar
          viewerTz={viewerTz}
          eventTz={event.timezone}
          onChange={setViewerTz}
          weekMode={weekMode}
        />
      </div>

      <ShareBar slug={event.slug} />

      {/* Mobile: one grid at a time. Two 3-column grids side by side on a phone
          would make both of them unusable. */}
      <div
        className="mt-3 grid grid-cols-2 gap-1 rounded-xl border p-1 lg:hidden"
        style={{ borderColor: 'var(--border)', background: 'var(--surface-raised)' }}
      >
        {(['mine', 'group'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className="rounded-lg py-1.5 text-sm font-semibold transition-colors"
            style={
              tab === key
                ? { background: 'var(--color-ember-500)', color: '#fff' }
                : { color: 'var(--text-muted)' }
            }
          >
            {key === 'mine' ? t('yourAvailability') : t('groupAvailability')}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-6 lg:mt-5 lg:grid-cols-2 lg:gap-8">
        <section className={tab === 'mine' ? '' : 'hidden lg:block'}>
          <PanelHead title={t('yourAvailability')}>
            {identity && <SaveBadge state={saveState} />}
          </PanelHead>

          {identity ? (
            <>
              {selected.size === 0 && (
                <p className="mb-1.5 text-xs leading-snug" style={{ color: 'var(--text-muted)' }}>
                  {t('howTo')}
                </p>
              )}
              <PaintGrid
                grid={grid}
                weekMode={weekMode}
                selected={selected}
                onChange={onPaint}
              />
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  {t('signedInAs', { name: identity.name })}
                </span>
                <button
                  type="button"
                  onClick={signOut}
                  className="font-medium underline underline-offset-2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t('notYou')}
                </button>
              </div>
            </>
          ) : (
            <NameGate slug={event.slug} onIdentified={onIdentified} />
          )}
        </section>

        <section className={tab === 'group' ? '' : 'hidden lg:block'}>
          <PanelHead title={t('groupAvailability')}>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {people.length > 0 ? t('responseCount', { count: people.length }) : ''}
            </span>
          </PanelHead>

          {people.length === 0 ? (
            <EmptyState text={t('noResponses')} />
          ) : (
            <>
              <HeatGrid
                grid={grid}
                weekMode={weekMode}
                slotNames={slotNames}
                total={total}
                activeSlot={activeSlot}
                onActiveSlot={setActiveSlot}
              />
              <SlotReadout
                activeSlot={activeSlot}
                slots={slots}
                slotNames={slotNames}
                people={people}
                viewerTz={viewerTz}
                locale={locale}
                slotMinutes={event.slotMinutes}
                weekMode={weekMode}
                focusNames={focusNames}
                onToggleName={(name) =>
                  setFocusNames((prev) => {
                    const next = new Set(prev)
                    if (next.has(name)) next.delete(name)
                    else next.add(name)
                    return next
                  })
                }
              />
            </>
          )}
        </section>
      </div>

      {people.length > 0 && (
        <BestTimes
          slots={slots}
          slotNames={slotNames}
          total={total}
          viewerTz={viewerTz}
          locale={locale}
          slotMinutes={event.slotMinutes}
          weekMode={weekMode}
        />
      )}
    </div>
  )
}

function PanelHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex h-5 items-center justify-between">
      <h2 className="text-sm font-bold tracking-tight">{title}</h2>
      {children}
    </div>
  )
}

function SaveBadge({ state }: { state: SaveState }) {
  const t = useTranslations('Event')
  if (state === 'idle') return null
  return (
    <span
      className="flex items-center gap-1.5 text-xs font-medium"
      style={{ color: 'var(--text-muted)' }}
    >
      {state === 'saving' ? (
        <>
          <span
            className="size-1.5 animate-pulse rounded-full"
            style={{ background: 'var(--color-ember-500)' }}
          />
          {t('saving')}
        </>
      ) : (
        <>
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5l3.5 3.5L13 5" />
          </svg>
          {t('saved')}
        </>
      )}
    </span>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <div
      className="flex h-32 items-center justify-center rounded-xl border border-dashed px-6 text-center text-sm"
      style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
    >
      {text}
    </div>
  )
}
