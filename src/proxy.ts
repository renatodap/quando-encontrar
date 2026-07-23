import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'
import { routing } from './i18n/routing'

// Next 16 renamed the "middleware" file convention to "proxy". This is what
// routes a bare "/" to pt-BR and "/en/..." to English.
const intlMiddleware = createMiddleware(routing)

export default function proxy(request: NextRequest) {
  // next-intl's own "as-needed" default-locale rewrite (bare "/" -> the
  // defaultLocale route, with no visible URL change) builds its internal
  // rewrite target with a plain `new URL()`, not `request.nextUrl.clone()`.
  // Once this app is mounted under a basePath, that target isn't
  // basePath-aware the way Next.js's own rewrite matching expects, and the
  // rewrite silently lands on the generic not-found page instead of
  // [locale]/page.tsx (404, confirmed against a live deploy under
  // NEXT_BASE_PATH). request.nextUrl.clone() IS basePath-aware, so doing
  // this one rewrite ourselves sidesteps the bug. Every other path (/en,
  // /e/[slug], the default-locale-prefix-collapsing redirect, etc.) already
  // works correctly through next-intl's own middleware.
  if (request.nextUrl.pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = `/${routing.defaultLocale}`
    return NextResponse.rewrite(url)
  }
  return intlMiddleware(request)
}

export const config = {
  matcher: ['/', '/((?!api|_next|_vercel|.*\\..*).*)'],
}
