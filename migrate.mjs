import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

/**
 * Run as Railway's pre-deploy step, so the schema is in place before the new
 * container starts serving. Uses only production dependencies — drizzle-kit is
 * a devDependency and won't survive the install prune.
 */
const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set')
  process.exit(1)
}

const client = postgres(url, { max: 1, ssl: 'require' })

try {
  await migrate(drizzle(client), { migrationsFolder: './drizzle' })
  console.log('migrations applied')
} catch (err) {
  console.error('migration failed:', err)
  process.exit(1)
} finally {
  await client.end()
}
