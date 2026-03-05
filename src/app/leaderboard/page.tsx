'use client'
import { useEffect, useState } from 'react'
import { Trophy, Crown, Zap, Swords } from 'lucide-react'
import { useSession } from 'next-auth/react'

interface LeaderEntry {
  rank:       number
  userId:     string
  username:   string
  level:      number
  rankLabel:  string
  score:      number
  totalGames: number
  totalWins:  number
}

export default function LeaderboardPage() {
  const { data: session } = useSession()
  const myId = (session?.user as { id?: string })?.id

  const [tab, setTab]       = useState<'alltime'|'weekly'|'solo'>('alltime')
  const [data, setData]     = useState<LeaderEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/leaderboard?type=${tab}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
  }, [tab])

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="flex items-center gap-3 mb-8">
        <Trophy className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-black text-white">Leaderboard</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {([
          { key: 'alltime', label: '🏆 All Time' },
          { key: 'weekly',  label: '📅 This Week' },
          { key: 'solo',    label: '🎯 Solo Best' },
        ] as const).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 py-2.5 rounded-xl font-semibold text-sm transition ${
              tab === key ? 'bg-brand-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="card h-14 animate-pulse" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <div className="card p-12 text-center text-gray-500">
          <Swords className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No games played yet. Be the first!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.map((entry) => (
            <div
              key={entry.userId}
              className={`card px-5 py-3.5 flex items-center gap-4 ${
                entry.userId === myId ? 'border-brand-500/40 bg-brand-600/10' : ''
              } ${entry.rank <= 3 ? 'border-gold-500/20' : ''}`}
            >
              {/* Rank */}
              <span className="w-8 text-center shrink-0">
                {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : (
                  <span className="text-gray-500 text-sm">{entry.rank}</span>
                )}
              </span>

              {/* Name & rank label */}
              <div className="flex-1 min-w-0">
                <div className={`font-bold truncate ${entry.userId === myId ? 'text-brand-300' : 'text-white'}`}>
                  {entry.username}
                  {entry.userId === myId && <span className="text-xs text-gray-500 ml-1">(you)</span>}
                </div>
                <div className="text-xs text-gray-500">{entry.rankLabel} · Lv {entry.level}</div>
              </div>

              {/* Stats */}
              <div className="text-right shrink-0">
                <div className="flex items-center gap-1 text-gold-400 font-bold justify-end">
                  <Zap className="w-3.5 h-3.5" />
                  {entry.score.toLocaleString()}
                </div>
                <div className="text-xs text-gray-500">
                  {tab === 'solo'
                    ? `${entry.totalGames} Sessions`
                    : `${entry.totalWins} Won / ${entry.totalGames} Games`}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
