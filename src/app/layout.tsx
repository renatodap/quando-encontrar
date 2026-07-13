import type { ReactNode } from 'react'
import './globals.css'

// The [locale] layout renders <html>/<body>. This root exists only because Next
// requires a layout at the top of the tree.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children
}
