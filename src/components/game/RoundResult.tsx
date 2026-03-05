'use client'
import type { RoundEndData } from '@/types'
import { CheckCircle, XCircle, Zap } from 'lucide-react'

interface RoundResultProps {
  data: RoundEndData
  currentUserId?: string
  roundNumber: number
  totalRounds: number
}

export function RoundResult({ data, currentUserId, roundNumber, totalRounds }: RoundResultProps) {
  const myAnswer = data.answers.find(a => a.userId === currentUserId)
  const isLast   = roundNumber >= totalRounds

  return (
    <div className="flex flex-col items-center gap-6 animate-fade-in w-full max-w-lg">
      {/* Correct word reveal */}
      <div className="text-center">
        <p className="text-gray-400 text-sm uppercase tracking-wider mb-1">The word was</p>
        <h2 className="text-5xl font-black text-white tracking-tight animate-bounce-in">
          {data.correctWord}
        </h2>
      </div>

      {/* My result */}
      {myAnswer && (
        <div className={`w-full rounded-2xl p-4 text-center border ${
          myAnswer.isCorrect
            ? 'bg-green-500/10 border-green-500/30'
            : 'bg-red-500/10 border-red-500/30'
        }`}>
          <div className="flex items-center justify-center gap-2 mb-1">
            {myAnswer.isCorrect
              ? <CheckCircle className="w-5 h-5 text-green-400" />
              : <XCircle    className="w-5 h-5 text-red-400" />
            }
            <span className={`font-bold text-lg ${myAnswer.isCorrect ? 'text-green-300' : 'text-red-300'}`}>
              {myAnswer.isCorrect ? 'Correct!' : 'Incorrect'}
            </span>
          </div>
          {myAnswer.answer && (
            <p className="text-gray-300 font-mono text-xl mb-1">
              Your answer: <span className={myAnswer.isCorrect ? 'text-green-300' : 'text-red-400 line-through'}>{myAnswer.answer}</span>
            </p>
          )}
          {myAnswer.isCorrect && (
            <div className="flex items-center justify-center gap-1 text-gold-400 font-bold">
              <Zap className="w-4 h-4" />
              +{myAnswer.points} points
            </div>
          )}
        </div>
      )}

      {/* All answers */}
      <div className="w-full space-y-2">
        <p className="text-xs uppercase tracking-wider text-gray-500">All answers</p>
        {data.answers
          .sort((a, b) => b.points - a.points)
          .map(a => (
            <div key={a.userId} className="flex items-center gap-3 card px-4 py-2.5">
              {a.isCorrect
                ? <CheckCircle className="w-4 h-4 text-green-400 shrink-0" />
                : <XCircle    className="w-4 h-4 text-red-400  shrink-0" />
              }
              <span className={`flex-1 font-medium text-sm ${a.userId === currentUserId ? 'text-brand-300' : 'text-gray-200'}`}>
                {a.username}
              </span>
              <span className={`font-mono text-sm ${a.isCorrect ? 'text-gray-200' : 'text-red-400'}`}>
                {a.answer || <em className="text-gray-600">no answer</em>}
              </span>
              {a.isCorrect && (
                <span className="text-gold-400 text-sm font-bold">+{a.points}</span>
              )}
            </div>
          ))
        }
      </div>

      {/* Scores */}
      <div className="w-full space-y-1.5">
        <p className="text-xs uppercase tracking-wider text-gray-500">Standings</p>
        {data.scores.map((s, i) => (
          <div key={s.userId} className="flex items-center gap-3 card px-4 py-2">
            <span className="text-gray-500 text-sm w-5 text-center">{i + 1}</span>
            <span className={`flex-1 text-sm font-medium ${s.userId === currentUserId ? 'text-brand-300' : 'text-gray-200'}`}>
              {s.username}
            </span>
            <span className="font-bold tabular-nums text-sm">{s.score}</span>
          </div>
        ))}
      </div>

      <p className="text-gray-500 text-sm animate-pulse">
        {isLast ? 'Calculating final results…' : 'Next round starting soon…'}
      </p>
    </div>
  )
}
