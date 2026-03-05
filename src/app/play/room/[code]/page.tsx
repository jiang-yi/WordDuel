'use client'
import { useEffect, useState, useCallback, useRef, Suspense } from 'react'
import { useSession } from 'next-auth/react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { getSocket, disconnectSocket } from '@/lib/socket-client'
import { WordPlayer } from '@/components/game/WordPlayer'
import { SpellingInput } from '@/components/game/SpellingInput'
import { Timer } from '@/components/game/Timer'
import { PlayerList } from '@/components/game/PlayerList'
import { RoundResult } from '@/components/game/RoundResult'
import { DIFFICULTY_LABELS, DIFFICULTY_COLORS } from '@/types'
import type { PublicPlayer, RoundStartData, RoundEndData, GameEndData } from '@/types'
import { ROUND_TIME_MS } from '@/lib/scoring'
import { playCorrect, playWrong } from '@/lib/sounds'
import { Copy, Crown, Play, Share2, Zap } from 'lucide-react'
import Link from 'next/link'

type Phase = 'waiting' | 'starting' | 'playing' | 'round_result' | 'game_over'

function GameRoomPageInner() {
  const { code }       = useParams<{ code: string }>()
  const { data: session } = useSession()
  const router         = useRouter()
  const searchParams   = useSearchParams()

  const user = session?.user as { id?: string; name?: string } | undefined

  const [phase, setPhase]         = useState<Phase>('waiting')
  const [players, setPlayers]     = useState<PublicPlayer[]>([])
  const [isHost, setIsHost]       = useState(searchParams.get('host') === 'true')
  const [difficulty, setDiff]     = useState(1)
  const [roundCount, setRC]       = useState(10)
  const [error, setError]         = useState('')
  const [copied, setCopied]       = useState(false)

  // Round state
  const [roundData, setRoundData]           = useState<RoundStartData | null>(null)
  const [roundStartTime, setRoundStartTime] = useState(0)
  const [submitted, setSubmitted]           = useState(false)
  const [submittedCount, setSubmittedCount] = useState(0)
  const [roundResult, setRoundResult]       = useState<RoundEndData | null>(null)
  const [gameEnd, setGameEnd]               = useState<GameEndData | null>(null)

  // Connect socket and register room listeners
  useEffect(() => {
    if (!user?.id) return
    const socket = getSocket()

    if (!socket.connected) {
      socket.connect()
    }

    // Restore initial room state passed from the lobby page
    const stored = sessionStorage.getItem('roomInit')
    if (stored) {
      try {
        const { players: p, difficulty: d, roundCount: rc } = JSON.parse(stored)
        setPlayers(p)
        setDiff(d)
        setRC(rc)
      } catch {}
      sessionStorage.removeItem('roomInit')
    }

    socket.on('player_joined', ({ player }: { player: PublicPlayer }) => {
      setPlayers(prev => {
        if (prev.find(p => p.userId === player.userId)) return prev
        return [...prev, player]
      })
    })

    socket.on('player_left', ({ userId, username }: { userId: string; username: string }) => {
      setPlayers(prev => prev.filter(p => p.userId !== userId))
    })

    socket.on('room_dissolved', ({ reason }: { reason: string }) => {
      alert(reason)
      router.push('/')
    })

    socket.on('game_started', () => {
      setPhase('starting')
    })

    socket.on('round_start', (data: RoundStartData) => {
      setRoundData(data)
      setSubmitted(false)
      setSubmittedCount(0)
      setRoundResult(null)
      setRoundStartTime(Date.now())
      setPhase('playing')
    })

    socket.on('player_submitted', ({ submittedCount, totalPlayers }: { userId: string; username: string; submittedCount: number; totalPlayers: number }) => {
      setSubmittedCount(submittedCount)
      // Update submitted status in players list
      setPlayers(prev => prev.map(p => ({ ...p })))
    })

    socket.on('round_end', (data: RoundEndData) => {
      setRoundResult(data)
      setPlayers(data.scores)
      setPhase('round_result')
    })

    socket.on('game_end', (data: GameEndData) => {
      setGameEnd(data)
      setPhase('game_over')
    })

    socket.on('word_replay', ({ word }: { word: string }) => {
      // TTS replay — trigger via WordPlayer ref (handled in component)
    })

    socket.on('error', ({ message }: { message: string }) => {
      setError(message)
    })

    // Handle room_joined for direct-link joins
    socket.on('room_joined', ({ players, difficulty: d, roundCount: rc }: { code: string; players: PublicPlayer[]; difficulty: number; roundCount: number }) => {
      setPlayers(players)
      setDiff(d)
      setRC(rc)
      setIsHost(players[0]?.userId === user.id)
    })

    // Handle room_created (host lands here)
    socket.on('room_created', ({ players: p, difficulty: d, roundCount: rc }: { code: string; players: PublicPlayer[]; difficulty: number; roundCount: number }) => {
      setPlayers(p)
      setDiff(d)
      setRC(rc)
      setIsHost(true)
    })

    return () => {
      socket.off('player_joined')
      socket.off('player_left')
      socket.off('room_dissolved')
      socket.off('game_started')
      socket.off('round_start')
      socket.off('player_submitted')
      socket.off('round_end')
      socket.off('game_end')
      socket.off('word_replay')
      socket.off('error')
      socket.off('room_joined')
      socket.off('room_created')
    }
  }, [user?.id, router])

  function startGame() {
    getSocket().emit('start_game', { code, userId: user?.id })
  }

  function handleSubmit(answer: string, timeMsec: number) {
    if (submitted) return
    setSubmitted(true)
    const isCorrect = answer.trim().toLowerCase() === roundData?.word.toLowerCase()
    if (isCorrect) playCorrect(); else playWrong()
    getSocket().emit('submit_answer', { code, userId: user?.id, answer, timeMsec })
  }

  function handleExpire() {
    if (submitted) return
    handleSubmit('', ROUND_TIME_MS)
  }

  function copyCode() {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // ── Waiting room ──────────────────────────────────────────────────────────

  if (phase === 'waiting' || phase === 'starting') {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        {/* Room code */}
        <div className="card p-6 text-center mb-6">
          <p className="text-gray-400 text-sm mb-2">Room Code</p>
          <div className="text-5xl font-black tracking-widest text-white font-mono mb-4">{code}</div>
          <button onClick={copyCode} className="btn-ghost mx-auto">
            {copied ? <><Check className="w-4 h-4 text-green-400" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy Code</>}
          </button>
          <p className="text-xs text-gray-600 mt-3">Share this code with friends to join</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm mb-4">
            {error}
          </div>
        )}

        {/* Room settings */}
        <div className="card px-5 py-4 mb-4 flex items-center gap-4">
          <span className={`badge ${DIFFICULTY_COLORS[difficulty]}`}>{DIFFICULTY_LABELS[difficulty]}</span>
          <span className="text-gray-400 text-sm">{roundCount} rounds</span>
        </div>

        {/* Player list */}
        <PlayerList players={players} currentUserId={user?.id} phase="waiting" />

        <div className="mt-6 flex gap-3">
          {isHost ? (
            <button
              onClick={startGame}
              disabled={phase === 'starting'}
              className="btn-gold flex-1 py-3 text-base"
            >
              <Play className="w-5 h-5" />
              {phase === 'starting' ? 'Starting…' : `Start Game (${players.length} player${players.length !== 1 ? 's' : ''})`}
            </button>
          ) : (
            <div className="flex-1 card px-5 py-3 text-center text-gray-400 text-sm animate-pulse">
              Waiting for host to start the game…
            </div>
          )}
        </div>
      </div>
    )
  }

  // ── Game over ─────────────────────────────────────────────────────────────

  if (phase === 'game_over' && gameEnd) {
    const me = gameEnd.finalScores.find(p => p.userId === user?.id)
    const isWinner = gameEnd.winner?.userId === user?.id

    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="text-center mb-8 animate-fade-in">
          <div className="text-6xl mb-3">{isWinner ? '🏆' : '🎮'}</div>
          <h1 className="text-4xl font-black text-white mb-2">
            {isWinner ? 'You Win!' : 'Game Over'}
          </h1>
          {gameEnd.winner && !isWinner && (
            <p className="text-gray-400">
              <Crown className="w-4 h-4 inline text-gold-400 mr-1" />
              {gameEnd.winner.username} wins!
            </p>
          )}
        </div>

        <div className="card p-5 mb-6 space-y-2">
          {gameEnd.finalScores.map((p, i) => (
            <div key={p.userId} className={`flex items-center gap-3 rounded-xl px-4 py-3 ${
              p.userId === user?.id ? 'bg-brand-600/20 border border-brand-500/30' : 'bg-white/5'
            }`}>
              <span className="text-sm text-gray-500 w-5">{i + 1}</span>
              {i === 0 && <Crown className="w-4 h-4 text-gold-400" />}
              <span className="flex-1 font-medium">{p.username}</span>
              <Zap className="w-3.5 h-3.5 text-gold-400" />
              <span className="font-bold tabular-nums">{p.score}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          <Link href="/" className="btn-ghost flex-1 text-center">Home</Link>
          <Link href="/play/room" className="btn-primary flex-1 text-center">New Game</Link>
        </div>
      </div>
    )
  }

  // ── Round result ──────────────────────────────────────────────────────────

  if (phase === 'round_result' && roundResult && roundData) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <RoundResult
          data={roundResult}
          currentUserId={user?.id}
          roundNumber={roundData.roundNumber}
          totalRounds={roundData.totalRounds}
        />
      </div>
    )
  }

  // ── Playing ───────────────────────────────────────────────────────────────

  if (phase === 'playing' && roundData) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span className={`badge ${DIFFICULTY_COLORS[roundData.difficulty]}`}>
              {DIFFICULTY_LABELS[roundData.difficulty]}
            </span>
            <span className="text-gray-400 text-sm">
              Round {roundData.roundNumber} / {roundData.totalRounds}
            </span>
          </div>
          <div className="text-sm text-gray-500">
            {submittedCount} / {players.length} submitted
          </div>
        </div>

        {/* Progress */}
        <div className="h-1.5 bg-white/10 rounded-full mb-8 overflow-hidden">
          <div
            className="h-full bg-brand-600 rounded-full transition-all duration-500"
            style={{ width: `${((roundData.roundNumber - 1) / roundData.totalRounds) * 100}%` }}
          />
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Main game area */}
          <div className="flex-1 flex flex-col items-center gap-8">
            <Timer durationMs={ROUND_TIME_MS} onExpire={handleExpire} paused={submitted} />
            <WordPlayer
              word={roundData.word}
              phonetic={roundData.phonetic}
              tts={roundData.tts}
              sentences={roundData.sentences}
              autoPlay={true}
            />
            <SpellingInput
              onSubmit={handleSubmit}
              startTime={roundStartTime}
              submitted={submitted}
            />
          </div>

          {/* Player sidebar */}
          <div className="w-full lg:w-56 shrink-0">
            <PlayerList
              players={players.map(p => ({
                ...p,
                submitted: false,  // we track via submittedCount not per-player in this view
              }))}
              currentUserId={user?.id}
              phase="playing"
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-gray-400 animate-pulse">Connecting…</div>
    </div>
  )
}

export default function GameRoomPage() {
  return (
    <Suspense>
      <GameRoomPageInner />
    </Suspense>
  )
}
