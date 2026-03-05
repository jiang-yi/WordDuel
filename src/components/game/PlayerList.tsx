'use client'
import type { PublicPlayer } from '@/types'
import { CheckCircle, Clock, Crown } from 'lucide-react'

interface PlayerListProps {
  players: PublicPlayer[]
  currentUserId?: string
  phase: 'waiting' | 'playing' | 'finished'
}

export function PlayerList({ players, currentUserId, phase }: PlayerListProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score)

  return (
    <div className="card p-4 space-y-2 w-full">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        Players ({players.length}/8)
      </h3>
      {sorted.map((p, i) => (
        <div
          key={p.userId}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
            p.userId === currentUserId ? 'bg-brand-600/20 border border-brand-500/30' : 'bg-white/5'
          }`}
        >
          {/* Rank/status icon */}
          <span className="w-6 text-center">
            {phase === 'finished' && i === 0 ? (
              <Crown className="w-4 h-4 text-gold-400 mx-auto" />
            ) : phase === 'playing' ? (
              p.submitted
                ? <CheckCircle className="w-4 h-4 text-green-400 mx-auto" />
                : <Clock className="w-4 h-4 text-gray-500 mx-auto animate-pulse" />
            ) : (
              <span className="text-gray-500 text-sm">{i + 1}</span>
            )}
          </span>

          {/* Name */}
          <span className={`flex-1 font-medium text-sm truncate ${p.userId === currentUserId ? 'text-brand-300' : 'text-gray-200'}`}>
            {p.username}
            {p.userId === currentUserId && <span className="text-gray-500 text-xs ml-1">(you)</span>}
          </span>

          {/* Streak flame */}
          {phase === 'playing' && p.streak >= 3 && (
            <span className="text-sm" title={`${p.streak} streak`}>🔥</span>
          )}

          {/* Score */}
          {phase !== 'waiting' && (
            <span className={`text-sm font-bold tabular-nums ${
              i === 0 && phase === 'finished' ? 'text-gold-400' : 'text-gray-300'
            }`}>
              {p.score}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
