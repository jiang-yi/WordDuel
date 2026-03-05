'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { getSocket } from '@/lib/socket-client'
import { unlockAudio } from '@/lib/sounds'
import { DIFFICULTY_LABELS } from '@/types'
import { Swords, Users, Copy, Check } from 'lucide-react'
import Link from 'next/link'

function RoomPageInner() {
  const { data: session } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const defaultJoin = searchParams.get('join') === 'true'

  const [tab, setTab]         = useState<'create'|'join'>(defaultJoin ? 'join' : 'create')
  const [difficulty, setDiff] = useState(1)
  const [roundCount, setRC]   = useState(10)
  const [code, setCode]       = useState('')
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied]   = useState(false)

  const user = session?.user as { id?: string; name?: string } | undefined

  function handleCreate() {
    if (!user?.id) { setError('Please sign in first.'); return }
    unlockAudio()
    setError('')
    setLoading(true)
    const socket = getSocket()
    socket.emit('create_room', {
      userId:     user.id,
      username:   user.name ?? 'Anonymous',
      difficulty,
      roundCount,
    })
    socket.once('room_created', ({ code, players, difficulty: d, roundCount: rc }: { code: string; players: unknown[]; difficulty: number; roundCount: number }) => {
      sessionStorage.setItem('roomInit', JSON.stringify({ players, difficulty: d, roundCount: rc }))
      setLoading(false)
      router.push(`/play/room/${code}?host=true`)
    })
    socket.once('error', ({ message }: { message: string }) => {
      setLoading(false)
      setError(message)
    })
  }

  function handleJoin() {
    if (!user?.id) { setError('Please sign in first.'); return }
    if (!code.trim()) { setError('Enter a room code.'); return }
    unlockAudio()
    setError('')
    setLoading(true)
    const socket = getSocket()
    socket.emit('join_room', {
      code:     code.toUpperCase().trim(),
      userId:   user.id,
      username: user.name ?? 'Anonymous',
    })
    socket.once('room_joined', (data: { players: unknown[]; difficulty: number; roundCount: number }) => {
      sessionStorage.setItem('roomInit', JSON.stringify(data))
      setLoading(false)
      router.push(`/play/room/${code.toUpperCase().trim()}`)
    })
    socket.once('error', ({ message }: { message: string }) => {
      setLoading(false)
      setError(message)
    })
  }

  if (!session) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="text-5xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-white mb-2">Sign in required</h2>
        <p className="text-gray-400 mb-6">You need an account to join multiplayer rooms.</p>
        <Link href="/login" className="btn-primary">Sign In</Link>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <h1 className="text-3xl font-black text-white mb-8 text-center">Multiplayer</h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('create')}
          className={`flex-1 py-2.5 rounded-xl font-semibold text-sm transition ${tab === 'create' ? 'bg-brand-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
        >
          <Swords className="w-4 h-4 inline mr-2" />Create Room
        </button>
        <button
          onClick={() => setTab('join')}
          className={`flex-1 py-2.5 rounded-xl font-semibold text-sm transition ${tab === 'join' ? 'bg-green-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
        >
          <Users className="w-4 h-4 inline mr-2" />Join Room
        </button>
      </div>

      <div className="card p-6 space-y-6">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        {tab === 'create' ? (
          <>
            <div>
              <label className="block text-sm text-gray-400 mb-3">Difficulty</label>
              <div className="grid grid-cols-2 gap-2">
                {([1,2,3,4,5,6,7,8,9,10,11,12] as const).map(d => (
                  <button
                    key={d}
                    onClick={() => setDiff(d)}
                    className={`rounded-xl px-2 py-2 text-xs font-semibold border transition ${
                      difficulty === d ? 'bg-brand-600 border-brand-500 text-white' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    Lv{d} {DIFFICULTY_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-3">Rounds</label>
              <div className="flex gap-2">
                {[5,10,15].map(n => (
                  <button key={n} onClick={() => setRC(n)}
                    className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition ${
                      roundCount === n ? 'bg-brand-600 border-brand-500 text-white' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >{n}</button>
                ))}
              </div>
            </div>

            <button onClick={handleCreate} disabled={loading} className="btn-gold w-full py-3 text-base">
              {loading ? 'Creating…' : 'Create Room'}
            </button>
          </>
        ) : (
          <>
            <div>
              <label className="block text-sm text-gray-400 mb-2">Room Code</label>
              <input
                type="text"
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                className="input text-2xl font-black text-center tracking-widest uppercase"
                placeholder="ABC123"
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
              />
            </div>
            <button onClick={handleJoin} disabled={loading || !code.trim()} className="btn-primary w-full py-3 text-base">
              {loading ? 'Joining…' : 'Join Room'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default function RoomPage() {
  return (
    <Suspense>
      <RoomPageInner />
    </Suspense>
  )
}
