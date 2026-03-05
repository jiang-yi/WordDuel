'use client'
import { useEffect, useState, useRef } from 'react'

interface TimerProps {
  durationMs: number
  onExpire?: () => void
  paused?: boolean
}

export function Timer({ durationMs, onExpire, paused = false }: TimerProps) {
  const [remaining, setRemaining] = useState(durationMs)
  const startRef  = useRef<number>(Date.now())
  const pausedRef = useRef(paused)

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    setRemaining(durationMs)
    startRef.current = Date.now()
  }, [durationMs])

  useEffect(() => {
    const id = setInterval(() => {
      if (pausedRef.current) return
      const elapsed = Date.now() - startRef.current
      const left    = Math.max(0, durationMs - elapsed)
      setRemaining(left)
      if (left <= 0) {
        clearInterval(id)
        onExpire?.()
      }
    }, 100)
    return () => clearInterval(id)
  }, [durationMs, onExpire])

  const seconds = Math.ceil(remaining / 1000)
  const pct     = remaining / durationMs          // 1 → 0
  const radius  = 40
  const circ    = 2 * Math.PI * radius
  const dash    = circ * pct

  const color = seconds > 10 ? '#3b82f6' : seconds > 5 ? '#f59e0b' : '#ef4444'

  return (
    <div className="relative flex items-center justify-center w-24 h-24">
      <svg className="absolute inset-0 -rotate-90" width="96" height="96">
        {/* Track */}
        <circle cx="48" cy="48" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
        {/* Progress */}
        <circle
          cx="48" cy="48" r={radius}
          fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 0.1s linear, stroke 0.3s' }}
        />
      </svg>
      <span
        className="text-3xl font-black tabular-nums"
        style={{ color }}
      >
        {seconds}
      </span>
    </div>
  )
}
