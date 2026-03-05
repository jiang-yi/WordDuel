// Solo game score submission
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { xpFromScore, levelFromXp } from '@/lib/scoring'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = (session.user as { id: string }).id
  const { score, correct, total, difficulty, wordResults } = await req.json()
  // wordResults: { word: string, isCorrect: boolean }[]

  const xp       = xpFromScore(score, false)
  const user     = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const newXp    = user.xp + xp
  const newLevel = levelFromXp(newXp)

  await prisma.user.update({
    where: { id: userId },
    data: {
      xp:           newXp,
      level:        newLevel,
      totalGames:   { increment: 1 },
      soloGames:    { increment: 1 },
      bestSoloScore: score > (user.bestSoloScore ?? 0) ? score : undefined,
      lastPlayedAt: new Date(),
    },
  })

  // Update per-word stats
  if (Array.isArray(wordResults)) {
    for (const { word, isCorrect } of wordResults) {
      await prisma.userWordStat.upsert({
        where:  { userId_word: { userId, word } },
        update: {
          correctCount: isCorrect ? { increment: 1 } : undefined,
          wrongCount:  !isCorrect ? { increment: 1 } : undefined,
          lastSeenAt:  new Date(),
        },
        create: {
          userId, word,
          correctCount: isCorrect ? 1 : 0,
          wrongCount:   isCorrect ? 0 : 1,
        },
      })
    }
  }

  // Perfect solo round achievement
  if (correct === total && total >= 5) {
    const exists = await prisma.achievement.findFirst({ where: { userId, type: 'perfect_round' } })
    if (!exists) await prisma.achievement.create({ data: { userId, type: 'perfect_round' } })
  }

  return NextResponse.json({ xpGained: xp, newXp, newLevel })
}
