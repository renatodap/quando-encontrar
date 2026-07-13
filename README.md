# Quando Encontrar

A When2Meet-style group scheduler in Portuguese and English. Pick days, share a
link, watch the overlap appear. No accounts, no passwords, no passcodes.

**Live:** https://web-production-5dc92.up.railway.app

Next.js 16 (App Router) · Postgres · Drizzle · next-intl · Tailwind 4 · Railway

---

## The two decisions everything else hangs off

### 1. The grid must survive a thumb

This is the whole product. Every review of every competitor lands on the same
complaint — *"drag-selecting on a touch screen is a coin flip"* — and it is never
about features or backend. Two things fix it, and both live in
[`src/components/PaintGrid.tsx`](src/components/PaintGrid.tsx):

- **`document.elementFromPoint()` on every move.** Touch pointers are *implicitly
  captured* to the element they started on, so `pointermove` keeps reporting that
  original cell no matter where the finger has actually travelled. Asking the
  document what is under the coordinates is the only way to know which cell you
  are over. Skip this and the grid paints exactly one cell on a phone.
- **`touch-action: none` on the paint surface.** Otherwise iOS Safari reads the
  drag as a scroll and discards the selection mid-stroke. The cost is that the
  grid cannot be scrolled by dragging it, which is why day columns *page* rather
  than scroll sideways, and why the time gutter sits outside the paint surface —
  it is the strip you can still drag to scroll the page.

Painting is rectangular, and whether a drag fills or erases is decided by the
cell you *started* on. Keyboard users get a roving tabindex with arrow keys.

### 2. Specific dates and recurring weekdays are different *types*

Not a UI variant — a different temporal type, and the one thing that is near
impossible to retrofit once real data exists. See
[`src/db/schema.ts`](src/db/schema.ts) and [`src/lib/time.ts`](src/lib/time.ts).

| mode | a slot is | `slot_key` stores |
|---|---|---|
| `dates` | an **absolute instant** | epoch **seconds**, UTC |
| `week` | a **floating wall clock** | minutes since Sunday 00:00 **in the event's zone** |

"Monday 09:00" has no absolute instant — whose Monday? Storing it as a fixed UTC
offset silently corrupts the event twice a year when DST moves. So a `week` event
carries an **IANA zone** (`America/Sao_Paulo`, never `UTC-3`) and is anchored to a
concrete week at render time in order to be convertible at all.

A real consequence, and it is correct: viewed from Tokyo, a Mon–Fri São Paulo
event **grows a Saturday column**, because Friday evening in Brazil genuinely is
Saturday morning in Japan. Weekdays are allowed to wrap.

`buildSlots()` is the only place the two modes diverge. Everything downstream —
grid, heatmap, timezone conversion — works on instants and never asks which mode
it is looking at.

---

## Data model

Three tables. One row per painted cell: a 7-day × 12h × 30min grid is 168 slots
per person, so a 30-person event is about 5k rows. A bitmask would save bytes we
do not need and cost us the ability to ask the database anything useful.

```
events        slug (nanoid — with no auth, the link IS the credential)
              mode · timezone · start/end minute · slot_minutes · dates[] | weekdays[]
responses     name + token   (the token lives in the browser; that is the whole "login")
availability  (response_id, slot_key)   ← composite primary key
```

**Identity without accounts.** You type a name. A token goes into `localStorage`,
which is what lets you come back and edit your row later, and what remembers the
events you have joined. A name that is already taken can be claimed by anyone who
says "that's me" — the honest version of what When2Meet has always done, but
surfaced as a confirmation instead of a silent overwrite.

---

## Local development

```bash
npm install
echo "DATABASE_URL=postgres://..." > .env.local
npm run migrate      # node --env-file=.env.local migrate.mjs
npm run dev
```

## Deploy

Railway builds with Railpack and runs `npm run migrate` as a pre-deploy step
(see [`railway.json`](railway.json)).

```bash
railway up --service web
```

Two deployment traps, both already handled — please do not undo them:

- **No `package-lock.json` is committed.** A lockfile generated on macOS cannot
  resolve Linux-only optional dependencies (`@next/swc-linux-*` and their
  transitive `@swc/helpers`), so `npm ci` fails on the builder with *"Missing:
  @swc/helpers from lock file"*. With no lockfile, Railpack runs `npm install`,
  which resolves correctly for the target platform. To reintroduce one, generate
  it inside Linux:
  `docker run --rm -v "$PWD":/app -w /app node:22-slim npm install --package-lock-only`
- **No `output: 'standalone'`.** Next's standalone server binds to
  `process.env.HOSTNAME`, which Docker sets to the container id — so it never
  listens on `0.0.0.0`, and the container exits silently with no error in the
  logs. Plain `next start` sidesteps it. `HOSTNAME=0.0.0.0` is also set on the
  service as a second line of defence.

## Localisation

Portuguese is the default for *everyone* (`localeDetection: false`), so `/` is
always pt-BR and English is a deliberate step to `/en`. pt-BR uses `DD/MM/YYYY`
and a 24-hour clock, per NBR 5892. Dates and times are formatted through `Intl`,
so the locale drives the format rather than a hand-maintained lookup table.

One trap worth knowing: CSS `capitalize` uppercases *every* word, which turns
pt-BR's "15 de jul." into "15 De Jul." Range labels use `first-letter:uppercase`.
