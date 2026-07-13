import {
  bigint,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

/**
 * An event is a grid of candidate time slots plus the people who painted them.
 *
 * The `mode` decides how a slot_key in `availability` must be read, and the two
 * readings are not interchangeable:
 *
 *   'dates' — the event is a set of real calendar dates. Every slot is an
 *             absolute instant, so slot_key is epoch SECONDS (UTC). Rendering
 *             into any viewer's timezone is exact and DST-safe.
 *
 *   'week'  — the event is a recurring weekly pattern. "Monday 09:00" is a wall
 *             clock with no absolute instant attached, so it CANNOT be stored as
 *             UTC without inventing a date. slot_key is instead minutes since
 *             Sunday 00:00 (0..10079) *in this event's timezone*. Converting for
 *             a viewer in another zone requires anchoring to a concrete week —
 *             see anchorWeekStart() in lib/time.ts.
 *
 * `timezone` is therefore load-bearing, not decoration, and must be an IANA name
 * ("America/Sao_Paulo"), never a fixed offset ("UTC-3"). A fixed offset does not
 * track DST, which silently corrupts every recurring event twice a year.
 */
export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** Public, unguessable. With no auth, this slug is the only credential. */
    slug: text('slug').notNull(),
    title: text('title').notNull(),

    mode: text('mode', { enum: ['dates', 'week'] }).notNull(),
    timezone: text('timezone').notNull(),

    /** Daily window, in minutes from midnight. Start inclusive, end exclusive. */
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    /** Cell height: 15, 30 or 60 minutes. */
    slotMinutes: integer('slot_minutes').notNull().default(30),

    /** mode='dates': the chosen calendar dates, as 'YYYY-MM-DD' in `timezone`. */
    dates: text('dates').array(),
    /** mode='week': the chosen weekdays, 0=Sunday .. 6=Saturday. */
    weekdays: smallint('weekdays').array(),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('events_slug_key').on(t.slug)],
)

/**
 * One row per participant. No accounts: identity is a display name plus a
 * bearer `token` the browser keeps in localStorage, which is what lets someone
 * come back and edit their own row without ever creating a password.
 */
export const responses = pgTable(
  'responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    token: text('token').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('responses_event_id_idx').on(t.eventId),
    // Names are unique per event so that "that's me" reclaim-by-name is
    // unambiguous. Two real Marias just become "Maria S." — a cheap price for
    // never having to disambiguate a duplicate row.
    uniqueIndex('responses_event_id_name_key').on(t.eventId, t.name),
  ],
)

/**
 * One row per painted cell. A 7-day x 12h x 30min grid is 168 slots per person,
 * so a 30-person event is ~5k rows — nothing. Storing a bitmask instead would
 * save bytes we do not need and cost us the ability to ask the database
 * anything useful about a slot.
 */
export const availability = pgTable(
  'availability',
  {
    responseId: uuid('response_id')
      .notNull()
      .references(() => responses.id, { onDelete: 'cascade' }),
    slotKey: bigint('slot_key', { mode: 'number' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.responseId, t.slotKey] }),
    index('availability_slot_key_idx').on(t.slotKey),
  ],
)

export const eventsRelations = relations(events, ({ many }) => ({
  responses: many(responses),
}))

export const responsesRelations = relations(responses, ({ one, many }) => ({
  event: one(events, { fields: [responses.eventId], references: [events.id] }),
  availability: many(availability),
}))

export const availabilityRelations = relations(availability, ({ one }) => ({
  response: one(responses, { fields: [availability.responseId], references: [responses.id] }),
}))

export type EventRow = typeof events.$inferSelect
export type ResponseRow = typeof responses.$inferSelect
