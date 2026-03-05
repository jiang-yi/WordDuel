import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { rankLabel } from '@/lib/scoring'
import { ACHIEVEMENT_META } from '@/types'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const achievements = await prisma.achievement.findMany({ where: { userId }, orderBy: { earnedAt: 'desc' } })

  // Recent games
  const recentGames = await prisma.gamePlayer.findMany({
    where:   { userId },
    include: { session: true },
    orderBy: { joinedAt: 'desc' },
    take:    10,
  })

  return NextResponse.json({
    id:         user.id,
    username:   user.username,
    level:      user.level,
    xp:         user.xp,
    rankLabel:  rankLabel(user.level),
    totalGames: user.totalGames,
    totalWins:  user.totalWins,
    winRate:    user.totalGames > 0 ? Math.round((user.totalWins / user.totalGames) * 100) : 0,
    streak:     user.streak,
    achievements: achievements.map(a => ({
      type:     a.type,
      earnedAt: a.earnedAt,
      meta:     ACHIEVEMENT_META[a.type] ?? { label: a.type, icon: '🏅', description: '' },
    })),
    recentGames: recentGames.map(g => ({
      sessionId:  g.sessionId,
      mode:       g.session.mode,
      difficulty: g.session.difficulty,
      score:      g.score,
      rank:       g.rank,
      playedAt:   g.joinedAt,
    })),
  })
}
