'use client'
import { useState, useEffect, useCallback } from 'react'
import { Volume2, RotateCcw } from 'lucide-react'

interface WordPlayerProps {
  word: string
  phonetic: string
  sentences: string[]
  tts?: string        // sentence containing the word, for richer pronunciation context
  autoPlay?: boolean
}

export function WordPlayer({ word, phonetic, sentences, tts, autoPlay = true }: WordPlayerProps) {
  const [playing, setPlaying] = useState(false)
  const [voice, setVoice]     = useState<SpeechSynthesisVoice | null>(null)

  // Pick the best English voice once voices are loaded
  useEffect(() => {
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices()
      const preferred = voices.find(v => v.lang === 'en-US' && v.name.includes('Google'))
        ?? voices.find(v => v.lang === 'en-US')
        ?? voices.find(v => v.lang.startsWith('en'))
        ?? voices[0]
      setVoice(preferred ?? null)
    }
    pickVoice()
    window.speechSynthesis.onvoiceschanged = pickVoice
    return () => { window.speechSynthesis.onvoiceschanged = null }
  }, [])

  const speakUtterance = useCallback((text: string, rate: number): Promise<void> => {
    return new Promise(resolve => {
      const utt = new SpeechSynthesisUtterance(text)
      if (voice) utt.voice = voice
      utt.rate  = rate
      utt.pitch = 1
      utt.lang  = 'en-US'
      utt.onend   = () => resolve()
      utt.onerror = () => resolve()
      window.speechSynthesis.speak(utt)
    })
  }, [voice])

  // Speak: word (slowly) → pause → TTS sentence
  const speak = useCallback(async (targetWord: string, rate = 0.8) => {
    window.speechSynthesis.cancel()
    setPlaying(true)
    await speakUtterance(targetWord, rate)
    if (tts) {
      // Short pause between word and sentence
      await new Promise(r => setTimeout(r, 500))
      await speakUtterance(tts, 0.9)
    }
    setPlaying(false)
  }, [voice, tts, speakUtterance])

  // Auto-play when word changes
  useEffect(() => {
    if (!word || !autoPlay) return
    const t = setTimeout(() => speak(word), 600)
    return () => clearTimeout(t)
  }, [word, autoPlay, speak])

  const handlePlay = () => speak(word)

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Big play button */}
      <button
        onClick={handlePlay}
        disabled={playing}
        className={`
          relative w-28 h-28 rounded-full flex items-center justify-center
          transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-brand-500/50
          ${playing
            ? 'bg-brand-600 scale-110 shadow-[0_0_40px_rgba(37,99,235,0.6)]'
            : 'bg-brand-700 hover:bg-brand-600 hover:scale-105 shadow-lg'
          }
        `}
        aria-label="Play word pronunciation"
      >
        <Volume2 className={`w-12 h-12 text-white ${playing ? 'animate-pulse' : ''}`} />
        {playing && (
          <span className="absolute inset-0 rounded-full border-4 border-brand-400 animate-ping opacity-50" />
        )}
      </button>

      {/* Replay */}
      <button
        onClick={() => speak(word, 0.65)}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition"
        aria-label="Replay slowly"
      >
        <RotateCcw className="w-3.5 h-3.5" /> Play slowly
      </button>

      {/* Context sentences */}
      <div className="w-full max-w-lg space-y-3">
        {sentences.map((s, i) => (
          <div key={i} className="card px-5 py-3 text-gray-300 text-base leading-relaxed">
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider mr-2">
              Clue {i + 1}
            </span>
            {s}
          </div>
        ))}
      </div>
    </div>
  )
}
