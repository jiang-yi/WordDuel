'use client'
import { useState, useCallback, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { WordPlayer } from '@/components/game/WordPlayer'
import { SpellingInput } from '@/components/game/SpellingInput'
import { Timer } from '@/components/game/Timer'
import { DIFFICULTY_LABELS, DIFFICULTY_COLORS } from '@/types'
import type { Word } from '@/types'
import { ROUND_TIME_MS } from '@/lib/scoring'
import { playCorrect, playWrong, unlockAudio } from '@/lib/sounds'
import { CheckCircle, XCircle, RotateCcw, Zap } from 'lucide-react'
import Link from 'next/link'

type Phase = 'setup' | 'playing' | 'result' | 'done'

interface RoundState {
  word: Word
  answer: string
  isCorrect: boolean
  timeMsec: number
  points: number
}

export default function SoloPage() {
  const { data: session } = useSession()
  const [phase, setPhase]         = useState<Phase>('setup')
  const [difficulty, setDifficulty] = useState(1)
  const [roundCount, setRoundCount] = useState(10)
  const [words, setWords]           = useState<Word[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [rounds, setRounds]         = useState<RoundState[]>([])
  const [submitted, setSubmitted]   = useState(false)
  const [roundStartTime, setRoundStartTime] = useState(0)
  const [timerKey, setTimerKey]     = useState(0)
  const [streak, setStreak]         = useState(0)
  const [totalScore, setTotalScore] = useState(0)
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')

  const currentWord = words[currentIdx]

  async function startGame() {
    unlockAudio()
    setLoading(true)
    setError('')
    try {
      const res  = await fetch(`/api/words?difficulty=${difficulty}&count=${roundCount}`)
      const data = await res.json()
      if (!Array.isArray(data) || data.length === 0) {
        setError('No words available for this difficulty. Please try another level.')
        return
      }
      setWords(data)
      setCurrentIdx(0)
      setRounds([])
      setTotalScore(0)
      setStreak(0)
      setSubmitted(false)
      setRoundStartTime(Date.now())
      setTimerKey(k => k + 1)
      setPhase('playing')
    } catch (e) {
      setError('Failed to load words. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(answer: string, timeMsec: number) {
    if (submitted) return
    setSubmitted(true)

    const isCorrect = answer.trim().toLowerCase() === currentWord.word.toLowerCase()
    if (isCorrect) playCorrect(); else playWrong()
    const newStreak = isCorrect ? streak + 1 : 0
    const streakBonus = Math.min(streak * 10, 50)
    const timeBonus   = Math.max(0, Math.floor((ROUND_TIME_MS - timeMsec) / 1000) * 3)
    const points      = isCorrect ? 100 + timeBonus + streakBonus : 0

    const roundState: RoundState = { word: currentWord, answer, isCorrect, timeMsec, points }
    const newRounds = [...rounds, roundState]

    setRounds(newRounds)
    setStreak(newStreak)
    setTotalScore(s => s + points)
    setPhase('result')

    // Auto-advance after 3s
    setTimeout(() => advance(newRounds), 3000)
  }

  function handleExpire() {
    if (submitted) return
    handleSubmit('', ROUND_TIME_MS)
  }

  function advance(currentRounds: RoundState[]) {
    const next = currentIdx + 1
    if (next >= words.length) {
      finishGame(currentRounds)
    } else {
      setCurrentIdx(next)
      setSubmitted(false)
      setRoundStartTime(Date.now())
      setTimerKey(k => k + 1)
      setPhase('playing')
    }
  }

  async function finishGame(finalRounds: RoundState[]) {
    setPhase('done')
    if (session?.user) {
      const correct = finalRounds.filter(r => r.isCorrect).length
      await fetch('/api/score', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: finalRounds.reduce((s, r) => s + r.points, 0),
          correct,
          total: finalRounds.length,
          difficulty,
          wordResults: finalRounds.map(r => ({ word: r.word.word, isCorrect: r.isCorrect })),
        }),
      })
    }
  }

  // ── Setup ─────────────────────────────────────────────────────────────────

  if (phase === 'setup') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <h1 className="text-3xl font-black text-white mb-8 text-center">Solo Practice</h1>

        <div className="card p-6 space-y-6">
          <div>
            <label className="block text-sm text-gray-400 mb-3">Difficulty</label>
            <div className="grid grid-cols-2 gap-2">
              {([1,2,3,4,5,6,7,8,9,10,11,12] as const).map(d => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold border transition ${
                    difficulty === d
                      ? 'bg-brand-600 border-brand-500 text-white'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  Lv{d} {DIFFICULTY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-3">Number of rounds</label>
            <div className="flex gap-2">
              {[5, 10, 15].map(n => (
                <button
                  key={n}
                  onClick={() => setRoundCount(n)}
                  className={`flex-1 rounded-xl py-2.5 text-sm font-semibold border transition ${
                    roundCount === n
                      ? 'bg-brand-600 border-brand-500 text-white'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">
              {error}
            </div>
          )}
          <button onClick={startGame} disabled={loading} className="btn-primary w-full py-3 text-base">
            {loading ? 'Loading…' : 'Start Game'}
          </button>
        </div>
      </div>
    )
  }

  // ── Done ──────────────────────────────────────────────────────────────────

  if (phase === 'done') {
    const correct   = rounds.filter(r => r.isCorrect).length
    const pct       = Math.round((correct / rounds.length) * 100)
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">{pct >= 90 ? '🏆' : pct >= 70 ? '🌟' : pct >= 50 ? '👍' : '📚'}</div>
          <h1 className="text-4xl font-black text-white mb-2">Game Over!</h1>
          <p className="text-gray-400">
            {correct}/{rounds.length} correct — {pct}%
          </p>
        </div>

        <div className="card p-5 mb-6">
          <div className="grid grid-cols-3 gap-4 text-center mb-4">
            <div>
              <div className="text-3xl font-black text-gold-400">{totalScore}</div>
              <div className="text-xs text-gray-500 mt-0.5">Total Score</div>
            </div>
            <div>
              <div className="text-3xl font-black text-green-400">{correct}</div>
              <div className="text-xs text-gray-500 mt-0.5">Correct</div>
            </div>
            <div>
              <div className="text-3xl font-black text-red-400">{rounds.length - correct}</div>
              <div className="text-xs text-gray-500 mt-0.5">Missed</div>
            </div>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {rounds.map((r, i) => (
              <div key={i} className="flex items-center gap-3 text-sm">
                {r.isCorrect
                  ? <CheckCircle className="w-4 h-4 text-green-400 shrink-0" />
                  : <XCircle    className="w-4 h-4 text-red-400  shrink-0" />
                }
                <span className="font-mono font-bold text-white w-32">{r.word.word}</span>
                {!r.isCorrect && r.answer && (
                  <span className="text-red-400 font-mono line-through">{r.answer}</span>
                )}
                {r.isCorrect && (
                  <span className="text-gold-400 text-xs ml-auto">+{r.points}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={() => setPhase('setup')} className="btn-primary flex-1">
            <RotateCcw className="w-4 h-4" /> Play Again
          </button>
          <Link href="/" className="btn-ghost flex-1 text-center">Home</Link>
        </div>
      </div>
    )
  }

  // ── Playing / Result ──────────────────────────────────────────────────────

  const lastRound = rounds[rounds.length - 1]

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header bar */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <span className={`badge ${DIFFICULTY_COLORS[difficulty]}`}>
            {DIFFICULTY_LABELS[difficulty]}
          </span>
          <span className="text-gray-400 text-sm">Round {currentIdx + 1} / {words.length}</span>
        </div>
        <div className="flex items-center gap-4">
          {streak >= 3 && (
            <span className="text-orange-400 font-bold text-sm">🔥 {streak} streak</span>
          )}
          <div className="flex items-center gap-1 text-gold-400 font-bold">
            <Zap className="w-4 h-4" />{totalScore}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-white/10 rounded-full mb-8 overflow-hidden">
        <div
          className="h-full bg-brand-600 rounded-full transition-all duration-500"
          style={{ width: `${((currentIdx) / words.length) * 100}%` }}
        />
      </div>

      {phase === 'playing' && currentWord && (
        <div className="flex flex-col items-center gap-8">
          <Timer key={timerKey} durationMs={ROUND_TIME_MS} onExpire={handleExpire} paused={submitted} />
          <WordPlayer
            word={currentWord.word}
            phonetic={currentWord.phonetic}
            tts={currentWord.tts}
            sentences={currentWord.sentences}
            autoPlay={true}
          />
          <SpellingInput
            onSubmit={handleSubmit}
            startTime={roundStartTime}
            submitted={submitted}
          />
        </div>
      )}

      {phase === 'result' && lastRound && (
        <div className="flex flex-col items-center gap-6 animate-fade-in">
          <div className="text-center">
            <p className="text-gray-400 text-sm mb-1">The word was</p>
            <h2 className="text-5xl font-black text-white">{lastRound.word.word}</h2>
          </div>

          <div className={`card p-5 w-full max-w-sm text-center border ${
            lastRound.isCorrect ? 'border-green-500/30 bg-green-500/10' : 'border-red-500/30 bg-red-500/10'
          }`}>
            {lastRound.isCorrect ? (
              <>
                <CheckCircle className="w-10 h-10 text-green-400 mx-auto mb-2" />
                <p className="text-green-300 font-bold text-lg">Correct!</p>
                <p className="text-gold-400 font-bold">+{lastRound.points} points</p>
              </>
            ) : (
              <>
                <XCircle className="w-10 h-10 text-red-400 mx-auto mb-2" />
                <p className="text-red-300 font-bold text-lg">Incorrect</p>
                {lastRound.answer && (
                  <p className="text-gray-300 text-sm mt-1">You wrote: <span className="font-mono text-red-400">{lastRound.answer}</span></p>
                )}
              </>
            )}
          </div>

          <p className="text-gray-500 text-sm animate-pulse">Next word coming up…</p>
        </div>
      )}
    </div>
  )
}
