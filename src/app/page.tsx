import Link from 'next/link'
import { Swords, Users, User, Trophy, Star } from 'lucide-react'
import { DIFFICULTY_LABELS } from '@/types'

export default function HomePage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-16">
      {/* Hero */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center gap-2 bg-gold-500/10 border border-gold-500/20 rounded-full px-4 py-1.5 text-gold-400 text-sm font-semibold mb-6">
          <Star className="w-4 h-4" /> Real-time Spelling Competition
        </div>
        <h1 className="text-6xl md:text-7xl font-black mb-4 tracking-tight">
          <span className="text-white">Word</span><span className="text-gold-400">Duel</span>
        </h1>
        <p className="text-gray-400 text-xl max-w-xl mx-auto">
          Listen. Spell. Win. Compete with friends in real-time spelling battles across 6 difficulty levels.
        </p>
      </div>

      {/* Mode cards */}
      <div className="grid md:grid-cols-3 gap-5 mb-16">
        <Link href="/play/solo" className="card p-6 hover:border-brand-500/40 hover:bg-gray-800 transition group block">
          <div className="w-12 h-12 rounded-xl bg-brand-600/20 flex items-center justify-center mb-4 group-hover:scale-110 transition">
            <User className="w-6 h-6 text-brand-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Solo Practice</h2>
          <p className="text-gray-400 text-sm">Practice at your own pace. Build your skills across all difficulty levels.</p>
          <div className="mt-4 text-brand-400 text-sm font-semibold group-hover:underline">Start practicing →</div>
        </Link>

        <Link href="/play/room" className="card p-6 hover:border-gold-500/40 hover:bg-gray-800 transition group block relative overflow-hidden">
          <div className="absolute top-3 right-3 badge bg-gold-500/20 text-gold-400">HOT</div>
          <div className="w-12 h-12 rounded-xl bg-gold-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition">
            <Swords className="w-6 h-6 text-gold-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Create Room</h2>
          <p className="text-gray-400 text-sm">Host a live duel. Invite friends with a 6-character code and compete in real-time.</p>
          <div className="mt-4 text-gold-400 text-sm font-semibold group-hover:underline">Create a room →</div>
        </Link>

        <Link href="/play/room?join=true" className="card p-6 hover:border-green-500/40 hover:bg-gray-800 transition group block">
          <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition">
            <Users className="w-6 h-6 text-green-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Join Room</h2>
          <p className="text-gray-400 text-sm">Enter a room code to join an existing game. Up to 8 players per room.</p>
          <div className="mt-4 text-green-400 text-sm font-semibold group-hover:underline">Join a game →</div>
        </Link>
      </div>

      {/* Difficulty reference */}
      <div className="card p-6 mb-8">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">Difficulty Levels</h3>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {([1,2,3,4,5,6,7,8,9,10,11,12] as const).map(d => {
            const examples: Record<number, string> = {
              1:  'cat, run, big',
              2:  'friend, school, water',
              3:  'necessary, believe, language',
              4:  'occurrence, privilege, entrepreneur',
              5:  'fluorescent, perseverance, sophisticated',
              6:  'chrysanthemum, ephemeral, loquacious',
              7:  'surreptitious, panegyric, abulia',
              8:  'analyze, criterion, hypothesis',
              9:  'perspicacious, verisimilitude, labyrinthine',
              10: 'autochthonous, borborygmus, appoggiatura',
              11: 'defervescence, onomatology, anfractuous',
              12: 'pulchritudinous, pusillanimous, logorrhea',
            }
            const icon = d <= 6 ? '⭐'.repeat(d) : d <= 9 ? '🔥'.repeat(d - 6) : d <= 11 ? '💎'.repeat(d - 9) : '🏆'
            return (
              <div key={d} className="bg-white/5 rounded-xl p-3 text-center">
                <div className="text-sm mb-1 truncate">{icon}</div>
                <div className="text-white text-xs font-semibold">{DIFFICULTY_LABELS[d]}</div>
                <div className="text-gray-500 text-xs mt-1 leading-tight">{examples[d]}</div>
              </div>
            )
          })}
        </div>
      </div>

      {/* CTA */}
      <div className="text-center">
        <Link href="/leaderboard" className="btn-ghost inline-flex">
          <Trophy className="w-4 h-4 text-gold-400" /> View Global Leaderboard
        </Link>
      </div>
    </div>
  )
}
