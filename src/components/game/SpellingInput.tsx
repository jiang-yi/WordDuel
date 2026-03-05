'use client'
import { useRef, useEffect, useState, FormEvent } from 'react'
import { Send } from 'lucide-react'

interface SpellingInputProps {
  onSubmit: (answer: string, timeMsec: number) => void
  startTime: number     // Date.now() when round started
  disabled?: boolean
  submitted?: boolean
}

export function SpellingInput({ onSubmit, startTime, disabled, submitted }: SpellingInputProps) {
  const [value, setValue] = useState('')
  const [shake, setShake]   = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setValue('')
    if (!disabled && !submitted) inputRef.current?.focus()
  }, [disabled, submitted, startTime])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) {
      setShake(true)
      setTimeout(() => setShake(false), 500)
      return
    }
    const timeMsec = Date.now() - startTime
    onSubmit(trimmed, timeMsec)
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={e => setValue(e.target.value)}
          disabled={disabled || submitted}
          placeholder={submitted ? 'Answer submitted!' : 'Type your spelling…'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-form-type="other"
          className={`
            input text-2xl font-mono text-center py-4 pr-16 tracking-widest
            ${shake ? 'animate-shake border-red-500' : ''}
            ${submitted ? 'border-green-500 bg-green-500/10 text-green-400' : ''}
          `}
        />
        <button
          type="submit"
          disabled={disabled || submitted || !value.trim()}
          className="absolute right-3 top-1/2 -translate-y-1/2 btn-primary px-3 py-1.5 text-sm"
          aria-label="Submit answer"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

      {!submitted && (
        <p className="text-center text-xs text-gray-500 mt-2">
          Press <kbd className="px-1.5 py-0.5 bg-white/10 rounded text-xs">Enter</kbd> to submit
        </p>
      )}
      {submitted && (
        <p className="text-center text-sm text-green-400 mt-2 animate-fade-in">
          ✓ Submitted — waiting for others…
        </p>
      )}
    </form>
  )
}
