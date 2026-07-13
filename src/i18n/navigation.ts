import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

// Always import Link / redirect / useRouter from here, never from
// next/navigation — those are not locale-aware and will silently drop the
// locale prefix from every URL they produce.
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing)
