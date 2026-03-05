import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getWordsByDifficulty, getAllWords } from '@/lib/words'
import type { Word } from '@/types'

/**
 * Weighted random selection without replacement.
 * - Never seen:        weight = 10
 * - Has wrong answers: weight = 10 + wrongCount * 8  (prioritised)
 * - Only correct:      weight = max(1, 6 - correctCount)  (fades away)
 */
function weightedSelect(
  pool: Word[],
  stats: Map<string, { correctCount: number; wrongCount: number }>,
  count: number,
): Word[] {
  const weighted = pool.map(w => {
    const s = stats.get(w.word)
    let weight: number
    if (!s) {
      weight = 10
    } else if (s.wrongCount > 0) {
      weight = 10 + s.wrongCount * 8
    } else {
      weight = Math.max(1, 6 - s.correctCount)
    }
    return { word: w, weight }
  })

  const result: Word[] = []
  const remaining = [...weighted]

  for (let i = 0; i < Math.min(count, remaining.length); i++) {
    const total = remaining.reduce((s, w) => s + w.weight, 0)
    let rand = Math.random() * total
    for (let j = 0; j < remaining.length; j++) {
      rand -= remaining[j].weight
      if (rand <= 0) {
        result.push(remaining[j].word)
        remaining.splice(j, 1)
        break
      }
    }
  }

  return result
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const difficulty = parseInt(searchParams.get('difficulty') ?? '1')
  const count      = parseInt(searchParams.get('count')      ?? '10')
  const all        = searchParams.get('all') === 'true'

  if (all) return NextResponse.json(getAllWords())

  const pool = getWordsByDifficulty(difficulty)

  // Try to personalise for logged-in users
  const session = await getServerSession(authOptions)
  const userId  = (session?.user as { id?: string })?.id

  if (userId) {
    const wordStrings = pool.map(w => w.word)
    const rows = await prisma.userWordStat.findMany({
      where: { userId, word: { in: wordStrings } },
      select: { word: true, correctCount: true, wrongCount: true },
    })
    const statsMap = new Map(rows.map(r => [r.word, r]))
    return NextResponse.json(weightedSelect(pool, statsMap, count))
  }

  // Anonymous — plain random
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return NextResponse.json(shuffled.slice(0, Math.min(count, pool.length)))
}
