'use client'

/**
 * The browser is the only place we keep anything about "you".
 *
 * There are no accounts, so a token in localStorage is what lets you come back
 * and edit the availability you already submitted, and a small list of slugs is
 * what gives you the event history that no-auth tools normally throw away.
 */

const IDENTITY = (slug: string) => `qe:id:${slug}`
const EVENTS = 'qe:events'

export type LocalIdentity = { name: string; token: string }

export function loadIdentity(slug: string): LocalIdentity | null {
  try {
    const raw = localStorage.getItem(IDENTITY(slug))
    return raw ? (JSON.parse(raw) as LocalIdentity) : null
  } catch {
    return null
  }
}

export function saveIdentity(slug: string, identity: LocalIdentity) {
  try {
    localStorage.setItem(IDENTITY(slug), JSON.stringify(identity))
  } catch {
    /* private mode, quota, whatever — the app still works, you just re-type your name */
  }
}

export function clearIdentity(slug: string) {
  try {
    localStorage.removeItem(IDENTITY(slug))
  } catch {}
}

export type RecentEvent = { slug: string; title: string; at: number }

export function rememberEvent(slug: string, title: string) {
  try {
    const list = loadRecentEvents().filter((e) => e.slug !== slug)
    list.unshift({ slug, title, at: Date.now() })
    localStorage.setItem(EVENTS, JSON.stringify(list.slice(0, 12)))
  } catch {}
}

export function loadRecentEvents(): RecentEvent[] {
  try {
    const raw = localStorage.getItem(EVENTS)
    return raw ? (JSON.parse(raw) as RecentEvent[]) : []
  } catch {
    return []
  }
}
