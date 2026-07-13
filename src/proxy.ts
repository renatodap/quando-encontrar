import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'

// Next 16 renamed the "middleware" file convention to "proxy". This is what
// routes a bare "/" to pt-BR and "/en/..." to English.
export default createMiddleware(routing)

export const config = {
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
}
