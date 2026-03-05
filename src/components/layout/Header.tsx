'use client'
import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { Swords, Trophy, User, LogOut, LogIn } from 'lucide-react'

export function Header() {
  const { data: session } = useSession()

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-gray-950/80 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-black text-xl tracking-tight">
          <Swords className="w-6 h-6 text-gold-400" />
          <span className="text-white">Word</span><span className="text-gold-400">Duel</span>
        </Link>

        <nav className="flex items-center gap-2">
          <Link href="/leaderboard" className="btn-ghost px-3 py-1.5 text-sm hidden sm:flex">
            <Trophy className="w-4 h-4" /> Leaderboard
          </Link>

          {session?.user ? (
            <>
              <Link href="/profile" className="btn-ghost px-3 py-1.5 text-sm hidden sm:flex">
                <User className="w-4 h-4" />
                {(session.user as { name?: string }).name}
              </Link>
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="btn-ghost px-3 py-1.5 text-sm"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <Link href="/login" className="btn-primary px-4 py-1.5 text-sm">
              <LogIn className="w-4 h-4" /> Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
