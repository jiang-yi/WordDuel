import rawWords from '../../data/words.json'
import type { Word } from '@/types'

// Attach generated IDs so the shape matches the DB Word type
const words: Word[] = rawWords.map((w, i) => ({
  id: String(i + 1),
  ...w,
  sentences: w.sentences,
}))

export function getWordsByDifficulty(difficulty: number): Word[] {
  return words.filter((w) => w.difficulty === difficulty)
}

export function getRandomWords(difficulty: number, count: number): Word[] {
  const pool = getWordsByDifficulty(difficulty)
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, Math.min(count, shuffled.length))
}

export function getAllWords(): Word[] {
  return words
}
