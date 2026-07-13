import { config } from 'dotenv'
import type { Config } from 'drizzle-kit'

// drizzle-kit runs outside Next, so it doesn't get .env.local for free.
config({ path: '.env.local', quiet: true })

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
} satisfies Config
