import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

// Set when the site is mounted under a path prefix (e.g. renatodap.me/quando-encontrar)
// instead of owning its own domain root. Unset once the project has its own domain.
const basePath = process.env.NEXT_BASE_PATH || undefined

const nextConfig: NextConfig = {
  ...(basePath ? { basePath } : {}),
  // basePath only auto-prefixes Next's own router/Link/_next internals — raw
  // fetch()/sendBeacon() calls to root-relative API paths need this exposed to
  // the client so they can prefix themselves. See EventView.tsx.
  env: { NEXT_PUBLIC_BASE_PATH: basePath || '' },
}

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

export default withNextIntl(nextConfig)
