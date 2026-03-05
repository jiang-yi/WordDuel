'use client'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { ACHIEVEMENT_META, DIFFICULTY_LABELS } from '@/types'
import { Trophy, Star, Zap, Target, Swords } from 'lucide-react'
import Link from 'next/link'

interface ProfileData {
  id:         string
  username:   string
  level:      number
  xp:         number
  rankLabel:  string
  totalGames: number
  totalWins:  number
  winRate:    number
  streak:     number
  achievements: { type: string; earnedAt: string; meta: { label: string; icon: string; description: string } }[]
  recentGames: { sessionId: string; mode: string; difficulty: number; score: number; rank: number | null; playedAt: string }[]
}

const RANK_COLORS = ['', 'text-green-400', 'text-blue-400', 'text-yellow-400', 'text-orange-400', 'text-red-400', 'text-purple-400']
const XP_PER_LEVEL = 200

export default function ProfilePage() {
  const { data: session, status } = useSession()
  const router   = useRouter()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (status === 'unauthenticated') { router.push('/login'); return }
    if (status !== 'authenticated')  return
    fetch('/api/profile')
      .then(r => r.json())
      .then(d => { setProfile(d); setLoading(false) })
  }, [status, router])

  if (loading || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="card h-24 animate-pulse" />)}
      </div>
    )
  }

  const xpInLevel = profile.xp % XP_PER_LEVEL
  const xpPct     = (xpInLevel / XP_PER_LEVEL) * 100

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 space-y-6">
      {/* Hero card */}
      <div className="card p-6">
        <div className="flex items-start gap-5">
          <div className="w-16 h-16 rounded-2xl bg-brand-600/30 flex items-center justify-center text-3xl shrink-0">
            {profile.level >= 6 ? '🐉' : profile.level >= 5 ? '🦅' : profile.level >= 4 ? '🦉' : profile.level >= 3 ? '🐸' : profile.level >= 2 ? '🐛' : '🐛'}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-black text-white">{profile.username}</h1>
            <p className={`font-semibold ${RANK_COLORS[Math.min(profile.level, 6)]}`}>
              {profile.rankLabel} · Level {profile.level}
            </p>
            {/* XP bar */}
            <div className="mt-3">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{xpInLevel} XP</span>
                <span>{XP_PER_LEVEL} XP to next level</span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-500 rounded-full transition-all"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total XP',   value: profile.xp.toLocaleString(),    icon: <Zap   className="w-4 h-4 text-gold-400" /> },
          { label: 'Games',      value: profile.totalGames,              icon: <Swords className="w-4 h-4 text-brand-400" /> },
          { label: 'Wins',       value: profile.totalWins,               icon: <Trophy className="w-4 h-4 text-gold-400" /> },
          { label: 'Win Rate',   value: `${profile.winRate}%`,           icon: <Target className="w-4 h-4 text-green-400" /> },
        ].map(s => (
          <div key={s.label} className="card p-3 text-center">
            <div className="flex justify-center mb-1">{s.icon}</div>
            <div className="text-xl font-black text-white">{s.value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Achievements */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">
          Achievements ({profile.achievements.length})
        </h2>
        {profile.achievements.length === 0 ? (
          <p className="text-gray-600 text-sm">Play games to earn achievements!</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {profile.achievements.map(a => (
              <div key={a.type} className="bg-white/5 rounded-xl p-3 flex items-center gap-3">
                <span className="text-2xl">{a.meta.icon}</span>
                <div>
                  <div className="text-sm font-semibold text-white">{a.meta.label}</div>
                  <div className="text-xs text-gray-500">{a.meta.description}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Locked achievements */}
      {(() => {
        const earnedTypes = new Set(profile.achievements.map(a => a.type))
        const locked = Object.entries(ACHIEVEMENT_META).filter(([type]) => !earnedTypes.has(type))
        if (!locked.length) return null
        return (
          <div className="card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">Locked</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {locked.map(([type, meta]) => (
                <div key={type} className="bg-white/5 rounded-xl p-3 flex items-center gap-3 opacity-40 grayscale">
                  <span className="text-2xl">{meta.icon}</span>
                  <div>
                    <div className="text-sm font-semibold text-white">{meta.label}</div>
                    <div className="text-xs text-gray-500">{meta.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {/* Recent games */}
      {profile.recentGames.length > 0 && (
        <div className="card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">Recent Games</h2>
          <div className="space-y-2">
            {profile.recentGames.map(g => (
              <div key={g.sessionId} className="flex items-center gap-4 text-sm">
                <span className="text-lg">{g.mode === 'solo' ? '👤' : '⚔️'}</span>
                <span className="text-gray-400 text-xs">{DIFFICULTY_LABELS[g.difficulty]}</span>
                <span className="flex-1 text-gray-300">
                  {g.rank ? `Ranked #${g.rank}` : 'Completed'}
                </span>
                <span className="text-gold-400 font-bold">+{g.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3 pb-8">
        <Link href="/play/solo"   className="btn-primary flex-1 text-center">Solo Practice</Link>
        <Link href="/play/room"   className="btn-ghost  flex-1 text-center">Multiplayer</Link>
        <Link href="/leaderboard" className="btn-ghost  flex-1 text-center">Leaderboard</Link>
      </div>
    </div>
  )
}
