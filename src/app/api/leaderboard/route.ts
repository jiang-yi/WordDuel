import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { rankLabel } from '@/lib/scoring'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') ?? 'alltime'  // alltime | weekly | solo

  let users

  if (type === 'solo') {
    const top = await prisma.user.findMany({
      where:   { soloGames: { gt: 0 } },
      orderBy: { bestSoloScore: 'desc' },
      take: 50,
    })
    users = top.map((u, i) => ({
      rank:       i + 1,
      userId:     u.id,
      username:   u.username,
      level:      u.level,
      rankLabel:  rankLabel(u.level),
      score:      u.bestSoloScore,
      totalGames: u.soloGames,
      totalWins:  0,
    }))
    return NextResponse.json(users)
  }

  if (type === 'weekly') {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    // Aggregate scores from the last 7 days
    const results = await prisma.gamePlayer.groupBy({
      by: ['userId'],
      where: { session: { finishedAt: { gte: since } } },
      _sum: { score: true },
      orderBy: { _sum: { score: 'desc' } },
      take: 50,
    })

    const userIds = results.map(r => r.userId)
    const userMap = await prisma.user.findMany({ where: { id: { in: userIds } } })
    const byId = Object.fromEntries(userMap.map(u => [u.id, u]))

    users = results.map((r, i) => ({
      rank:       i + 1,
      userId:     r.userId,
      username:   byId[r.userId]?.username ?? 'Unknown',
      level:      byId[r.userId]?.level    ?? 1,
      rankLabel:  rankLabel(byId[r.userId]?.level ?? 1),
      score:      r._sum.score ?? 0,
      totalGames: byId[r.userId]?.totalGames ?? 0,
      totalWins:  byId[r.userId]?.totalWins  ?? 0,
    }))
  } else {
    const top = await prisma.user.findMany({
      orderBy: { xp: 'desc' },
      take: 50,
    })
    users = top.map((u, i) => ({
      rank:       i + 1,
      userId:     u.id,
      username:   u.username,
      level:      u.level,
      rankLabel:  rankLabel(u.level),
      score:      u.xp,
      totalGames: u.totalGames,
      totalWins:  u.totalWins,
    }))
  }

  return NextResponse.json(users)
}
