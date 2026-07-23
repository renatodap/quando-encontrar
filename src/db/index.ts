import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

type DB = PostgresJsDatabase<typeof schema>

// `db` below is a Proxy that calls connect() on every property access, so the
// pool MUST be cached — otherwise each `db.query…` builds a fresh postgres()
// pool that is never closed, and Postgres soon refuses with "too many clients
// already" (53300). Caching on globalThis also survives Next dev HMR reloads,
// which would otherwise leak a pool per edit. Correct in every environment.
const globalForDb = globalThis as unknown as { client?: postgres.Sql; db?: DB }

function connect(): DB {
  if (globalForDb.db) return globalForDb.db

  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')

  // SSL is only needed for a public/managed Postgres proxy (e.g. Railway's own
  // host, or a URL that explicitly opts in via sslmode=require). The shared
  // Coolify Postgres instance runs on the internal Docker network without TLS,
  // same as Railway's *internal* host — so the default here is "no SSL".
  const needsSsl = /railway|rlwy|sslmode=require/.test(url)
  const client =
    globalForDb.client ??
    postgres(url, {
      max: 8,
      ssl: needsSsl ? 'require' : false,
    })

  const db = drizzle(client, { schema })
  globalForDb.client = client
  globalForDb.db = db
  return db
}

/**
 * Connects on first use rather than on import, so `next build` — which loads
 * every module to collect routes — doesn't need a reachable database.
 */
export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = connect() as unknown as Record<string | symbol, unknown>
    const value = real[prop]
    return typeof value === 'function' ? value.bind(real) : value
  },
})

export { schema }
