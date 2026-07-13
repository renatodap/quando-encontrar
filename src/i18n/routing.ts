import { defineRouting } from 'next-intl/routing'

export const locales = ['pt-BR', 'en'] as const
export type Locale = (typeof locales)[number]

export const routing = defineRouting({
  locales,
  defaultLocale: 'pt-BR',
  // Portuguese is the default for everyone, not just for browsers that ask for
  // it. With detection on, an en-US browser would be redirected to /en before
  // anyone had a chance to choose — so "/" is always pt-BR, and English is a
  // deliberate step to /en.
  localeDetection: false,
  localePrefix: 'as-needed',
})
