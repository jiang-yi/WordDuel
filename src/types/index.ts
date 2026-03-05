export interface Word {
  id: string
  word: string
  difficulty: number
  phonetic: string
  definition: string
  tts?: string
  sentences: string[]
}

export interface RoomPlayer {
  socketId: string
  userId: string
  username: string
  score: number
  streak: number
  rank?: number
  submitted?: boolean
}

export interface SubmittedAnswer {
  answer: string
  isCorrect: boolean
  points: number
  timeMsec: number
}

export interface Room {
  code: string
  hostSocketId: string
  sessionId: string
  difficulty: number
  roundCount: number
  currentRound: number
  status: 'waiting' | 'playing' | 'finished'
  players: Map<string, RoomPlayer>   // keyed by userId
  currentWord?: Word
  roundStartTime?: number
  answers: Map<string, SubmittedAnswer>  // keyed by userId
  roundTimer?: ReturnType<typeof setTimeout>
}

// ── Socket.io event payloads ─────────────────────────────────────────────────

export interface CreateRoomPayload {
  userId: string
  username: string
  difficulty: number
  roundCount: number
}

export interface JoinRoomPayload {
  code: string
  userId: string
  username: string
}

export interface StartGamePayload {
  code: string
  userId: string
}

export interface SubmitAnswerPayload {
  code: string
  userId: string
  answer: string
  timeMsec: number
}

export interface ReplayWordPayload {
  code: string
}

// ── Client-facing types ──────────────────────────────────────────────────────

export interface PublicPlayer {
  userId: string
  username: string
  score: number
  streak: number
  submitted?: boolean
}

export interface RoundStartData {
  roundNumber: number
  totalRounds: number
  word: string
  phonetic: string
  definition: string
  tts?: string
  sentences: string[]
  difficulty: number
}

export interface PlayerAnswer {
  userId: string
  username: string
  answer: string
  isCorrect: boolean
  points: number
  timeMsec: number
}

export interface RoundEndData {
  correctWord: string
  answers: PlayerAnswer[]
  scores: PublicPlayer[]
}

export interface GameEndData {
  finalScores: PublicPlayer[]
  winner: PublicPlayer | null
}

export const DIFFICULTY_LABELS: Record<number, string> = {
  1:  'Foundation',
  2:  'Year 1–2',
  3:  'Year 3–4',
  4:  'Year 5–6',
  5:  'Year 7–8',
  6:  'Year 9–10',
  7:  'Year 11–12',
  8:  'University',
  9:  'Academic',
  10: 'Expert',
  11: 'Scholar',
  12: 'Championship',
}

export const DIFFICULTY_COLORS: Record<number, string> = {
  1:  'bg-emerald-100 text-emerald-800',
  2:  'bg-green-100 text-green-800',
  3:  'bg-teal-100 text-teal-800',
  4:  'bg-cyan-100 text-cyan-800',
  5:  'bg-blue-100 text-blue-800',
  6:  'bg-indigo-100 text-indigo-800',
  7:  'bg-violet-100 text-violet-800',
  8:  'bg-purple-100 text-purple-800',
  9:  'bg-fuchsia-100 text-fuchsia-800',
  10: 'bg-orange-100 text-orange-800',
  11: 'bg-red-100 text-red-800',
  12: 'bg-yellow-100 text-yellow-900',
}

export const ACHIEVEMENT_META: Record<string, { label: string; icon: string; description: string }> = {
  on_fire:       { label: 'On Fire',       icon: '🔥', description: 'Correct 5 in a row' },
  speed_demon:   { label: 'Speed Demon',   icon: '⚡', description: 'Answer correctly in under 5 seconds' },
  perfect_round: { label: 'Perfect Round', icon: '💎', description: 'All correct in one game' },
  champion:      { label: 'Champion',      icon: '👑', description: 'Win a multiplayer game' },
  daily_warrior: { label: 'Daily Warrior', icon: '📅', description: 'Play 7 days in a row' },
  first_duel:    { label: 'First Duel',    icon: '⚔️', description: 'Complete your first multiplayer match' },
  century:       { label: 'Century',       icon: '💯', description: 'Score 100 points in a single round' },
}
