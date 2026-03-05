/** Play simple tones using Web Audio API — no external files needed */

let _ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!_ctx) _ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
  return _ctx
}

/**
 * Must be called inside a user-gesture handler (button click etc.).
 * Unlocks both Web Audio API and Web Speech API on iOS Safari.
 */
export function unlockAudio() {
  // Unlock Web Audio API
  const ctx = getCtx()
  if (ctx && ctx.state === 'suspended') ctx.resume()

  // Unlock Web Speech API — speak a silent utterance
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    const utt = new SpeechSynthesisUtterance('')
    utt.volume = 0
    window.speechSynthesis.speak(utt)
  }
}

function playTone(
  frequencies: { freq: number; start: number; duration: number }[],
  type: OscillatorType = 'sine',
  volume = 0.3,
) {
  const ctx = getCtx()
  if (!ctx) return

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, ctx.currentTime)
  gain.connect(ctx.destination)

  frequencies.forEach(({ freq, start, duration }) => {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
    osc.connect(gain)
    osc.start(ctx.currentTime + start)
    osc.stop(ctx.currentTime + start + duration)
  })

  // Fade out
  const totalEnd = Math.max(...frequencies.map(f => f.start + f.duration))
  gain.gain.setValueAtTime(volume, ctx.currentTime + totalEnd - 0.05)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + totalEnd)
}

/** Pleasant ascending chime — correct answer */
export function playCorrect() {
  playTone([
    { freq: 660, start: 0,    duration: 0.12 },
    { freq: 880, start: 0.12, duration: 0.12 },
    { freq: 1100, start: 0.24, duration: 0.2  },
  ], 'sine', 0.25)
}

/** Low buzzer — wrong answer */
export function playWrong() {
  playTone([
    { freq: 220, start: 0,    duration: 0.15 },
    { freq: 180, start: 0.15, duration: 0.25 },
  ], 'sawtooth', 0.2)
}
