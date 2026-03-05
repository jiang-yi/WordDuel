/** Total time per round in ms */
export const ROUND_TIME_MS = 30_000

/** Answers slower than this are considered "too slow" and capped at 1 point */
export const SLOW_THRESHOLD_MS = 20_000

/**
 * Calculate points for a round answer.
 * - Wrong: -1
 * - Correct but slow (>20s): 1
 * - Correct and fast: 100 + time bonus + streak bonus
 * - First correct: +1 applied separately in endRound
 */
export function calculatePoints(
  isCorrect: boolean,
  timeMsec: number,
  streak: number,
): number {
  if (!isCorrect) return -1
  if (timeMsec > SLOW_THRESHOLD_MS) return 1
  const timeBonus   = Math.max(0, Math.floor((ROUND_TIME_MS - timeMsec) / 1000) * 3)
  const streakBonus = Math.min(streak * 10, 50)
  return 100 + timeBonus + streakBonus
}

/** XP awarded at game end based on final score */
export function xpFromScore(score: number, isWinner: boolean): number {
  return Math.floor(score / 10) + (isWinner ? 50 : 10)
}

/** Determine new level from total XP (every 200 XP = 1 level) */
export function levelFromXp(xp: number): number {
  return Math.floor(xp / 200) + 1
}

/** Rank label names */
export const RANK_NAMES = [
  '',           // 0 — unused
  'Caterpillar',
  'Frog',
  'Owl',
  'Eagle',
  'Dragon',
  'Spell Master',
]

export function rankLabel(level: number): string {
  return RANK_NAMES[Math.min(level, RANK_NAMES.length - 1)] ?? 'Spell Master'
}
