import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

type DB = PostgresJsDatabase<typeof schema>

// Next dev reloads modules on every edit; without a global the pool would leak a
// connection per reload until Postgres started refusing new ones.
const globalForDb = globalThis as unknown as { client?: postgres.Sql; db?: DB }

function connect(): DB {
  if (globalForDb.db) return globalForDb.db

  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')

  const local = url.includes('localhost') || url.includes('127.0.0.1')
  const client =
    globalForDb.client ??
    postgres(url, {
      max: 8,
      // Railway's Postgres speaks TLS but presents a self-signed certificate on
      // the private network, so full verification fails on a perfectly good link.
      ssl: local ? false : 'require',
    })

  const db = drizzle(client, { schema })
  if (process.env.NODE_ENV !== 'production') {
    globalForDb.client = client
    globalForDb.db = db
  }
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
