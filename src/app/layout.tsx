import type { Metadata } from 'next'
import './globals.css'
import { Providers } from './providers'
import { Header } from '@/components/layout/Header'

export const metadata: Metadata = {
  title: 'WordDuel — Spelling Competition',
  description: 'Real-time multiplayer spelling competition for kids and learners',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          <main className="min-h-screen pt-16">{children}</main>
        </Providers>
      </body>
    </html>
  )
}
