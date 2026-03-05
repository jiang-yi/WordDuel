import type { Server, Socket } from 'socket.io'
import { getRandomWords } from '@/lib/words'
import { calculatePoints, ROUND_TIME_MS, xpFromScore, levelFromXp } from '@/lib/scoring'
import type {
  Room, RoomPlayer, Word,
  CreateRoomPayload, JoinRoomPayload, StartGamePayload,
  SubmitAnswerPayload, PublicPlayer, RoundEndData, GameEndData,
} from '@/types'

// ── In-memory room registry ──────────────────────────────────────────────────

const rooms = new Map<string, Room>()

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return rooms.has(code) ? generateCode() : code
}

function toPublicPlayer(p: RoomPlayer): PublicPlayer {
  return { userId: p.userId, username: p.username, score: p.score, streak: p.streak, submitted: p.submitted }
}

// ── Round lifecycle ──────────────────────────────────────────────────────────

async function startRound(io: Server, room: Room) {
  const word = room.currentWord!
  room.roundStartTime = Date.now()
  room.answers.clear()

  // Reset submitted flag
  for (const p of room.players.values()) p.submitted = false

  io.to(room.code).emit('round_start', {
    roundNumber: room.currentRound,
    totalRounds: room.roundCount,
    word:        word.word,
    phonetic:    word.phonetic,
    definition:  word.definition,
    sentences:   word.sentences,
    difficulty:  word.difficulty,
  })

  // Auto-end after time limit
  room.roundTimer = setTimeout(() => endRound(io, room), ROUND_TIME_MS + 2000)
}

async function endRound(io: Server, room: Room) {
  if (room.roundTimer) clearTimeout(room.roundTimer)

  const word = room.currentWord!
  const playerAnswers = []

  for (const player of room.players.values()) {
    const ans = room.answers.get(player.userId)
    if (ans) {
      player.score += ans.points
      if (ans.isCorrect) player.streak += 1
      else              player.streak  = 0
    } else {
      // No submission — mark wrong, reset streak
      room.answers.set(player.userId, { answer: '', isCorrect: false, points: 0, timeMsec: ROUND_TIME_MS })
      player.streak = 0
    }

    const a = room.answers.get(player.userId)!
    playerAnswers.push({
      userId:    player.userId,
      username:  player.username,
      answer:    a.answer,
      isCorrect: a.isCorrect,
      points:    a.points,
      timeMsec:  a.timeMsec,
    })
  }

  const scores: PublicPlayer[] = [...room.players.values()]
    .map(toPublicPlayer)
    .sort((a, b) => b.score - a.score)

  const payload: RoundEndData = { correctWord: word.word, answers: playerAnswers, scores }
  io.to(room.code).emit('round_end', payload)

  // Advance to next round after 4s pause
  setTimeout(() => {
    if (room.status !== 'playing') return
    room.currentRound += 1

    if (room.currentRound > room.roundCount) {
      endGame(io, room)
    } else {
      // Pick next word (pre-loaded word list)
      const wordList = (room as Room & { wordList: Word[] }).wordList
      room.currentWord = wordList[room.currentRound - 1]
      startRound(io, room)
    }
  }, 4500)
}

async function endGame(io: Server, room: Room) {
  room.status = 'finished'

  const sorted = [...room.players.values()].sort((a, b) => b.score - a.score)

  // Assign ranks
  sorted.forEach((p, i) => { p.rank = i + 1 })

  const finalScores: PublicPlayer[] = sorted.map(toPublicPlayer)
  const winner = sorted[0] ?? null

  const payload: GameEndData = { finalScores, winner: winner ? toPublicPlayer(winner) : null }
  io.to(room.code).emit('game_end', payload)

  // Persist scores to DB asynchronously (import lazily to avoid top-level prisma init in server.js context)
  try {
    const { prisma } = await import('@/lib/db')
    const session = await prisma.gameSession.findUnique({ where: { roomCode: room.code } })
    if (!session) return

    for (const p of sorted) {
      const isWinner = p.rank === 1
      const xp = xpFromScore(p.score, isWinner)

      await prisma.gamePlayer.updateMany({
        where: { sessionId: session.id, userId: p.userId },
        data:  { score: p.score, rank: p.rank },
      })

      const user = await prisma.user.findUnique({ where: { id: p.userId } })
      if (!user) continue

      const newXp    = user.xp + xp
      const newLevel = levelFromXp(newXp)

      await prisma.user.update({
        where: { id: p.userId },
        data: {
          xp,
          level:      newLevel,
          totalGames: { increment: 1 },
          totalWins:  isWinner ? { increment: 1 } : undefined,
          lastPlayedAt: new Date(),
        },
      })

      // Achievements
      if (isWinner) await grantAchievement(prisma, p.userId, 'champion')
      if (sorted.every(s => room.answers.get(s.userId)?.isCorrect)) {
        await grantAchievement(prisma, p.userId, 'perfect_round')
      }
    }

    await prisma.gameSession.update({
      where: { id: session.id },
      data:  { status: 'finished', finishedAt: new Date() },
    })
  } catch (e) {
    console.error('[socket] endGame DB error', e)
  }

  rooms.delete(room.code)
}

async function grantAchievement(prisma: any, userId: string, type: string) {
  const exists = await prisma.achievement.findFirst({ where: { userId, type } })
  if (!exists) await prisma.achievement.create({ data: { userId, type } })
}

// ── Main handler ─────────────────────────────────────────────────────────────

export function registerSocketHandlers(io: Server) {
  io.on('connection', (socket: Socket) => {
    // ── Create room ──────────────────────────────────────────────────────────
    socket.on('create_room', async (payload: CreateRoomPayload) => {
      const { userId, username, difficulty, roundCount } = payload

      const code = generateCode()
      const wordList = getRandomWords(difficulty, roundCount)

      if (wordList.length < roundCount) {
        socket.emit('error', { message: 'Not enough words for this difficulty. Try a lower round count.' })
        return
      }

      const room: Room & { wordList: Word[] } = {
        code,
        hostSocketId: socket.id,
        sessionId:    '',        // filled after DB insert
        difficulty,
        roundCount,
        currentRound: 1,
        status:       'waiting',
        players:      new Map(),
        answers:      new Map(),
        wordList,
        currentWord:  wordList[0],
      }

      room.players.set(userId, { socketId: socket.id, userId, username, score: 0, streak: 0 })

      try {
        const { prisma } = await import('@/lib/db')
        const session = await prisma.gameSession.create({
          data: { roomCode: code, mode: 'multi', difficulty, roundCount, hostId: userId },
        })
        room.sessionId = session.id

        await prisma.gamePlayer.create({ data: { sessionId: session.id, userId } })
      } catch (e) {
        console.error('[socket] create_room DB error', e)
      }

      rooms.set(code, room)
      socket.join(code)

      socket.emit('room_created', {
        code,
        players: [toPublicPlayer(room.players.get(userId)!)],
        difficulty,
        roundCount,
      })
    })

    // ── Join room ────────────────────────────────────────────────────────────
    socket.on('join_room', async (payload: JoinRoomPayload) => {
      const { code, userId, username } = payload

      const room = rooms.get(code) as (Room & { wordList: Word[] }) | undefined
      if (!room) { socket.emit('error', { message: 'Room not found.' }); return }
      if (room.status !== 'waiting') { socket.emit('error', { message: 'Game already in progress.' }); return }
      if (room.players.size >= 8) { socket.emit('error', { message: 'Room is full (max 8 players).' }); return }

      room.players.set(userId, { socketId: socket.id, userId, username, score: 0, streak: 0 })
      socket.join(code)

      try {
        const { prisma } = await import('@/lib/db')
        const session = await prisma.gameSession.findUnique({ where: { roomCode: code } })
        if (session) await prisma.gamePlayer.create({ data: { sessionId: session.id, userId } })
      } catch (e) {
        console.error('[socket] join_room DB error', e)
      }

      const players = [...room.players.values()].map(toPublicPlayer)

      // Tell the new joiner the current room state
      socket.emit('room_joined', { code, players, difficulty: room.difficulty, roundCount: room.roundCount })

      // Tell everyone else a new player joined
      socket.to(code).emit('player_joined', { player: toPublicPlayer(room.players.get(userId)!) })
    })

    // ── Start game (host only) ───────────────────────────────────────────────
    socket.on('start_game', (payload: StartGamePayload) => {
      const { code, userId } = payload
      const room = rooms.get(code) as (Room & { wordList: Word[] }) | undefined
      if (!room) { socket.emit('error', { message: 'Room not found.' }); return }
      if (room.hostSocketId !== socket.id) { socket.emit('error', { message: 'Only the host can start.' }); return }
      if (room.players.size < 1) { socket.emit('error', { message: 'Need at least 1 player.' }); return }

      room.status = 'playing'
      room.currentRound = 1
      room.currentWord = room.wordList[0]

      io.to(code).emit('game_started', { totalRounds: room.roundCount })

      setTimeout(() => startRound(io, room), 1500)
    })

    // ── Submit answer ────────────────────────────────────────────────────────
    socket.on('submit_answer', (payload: SubmitAnswerPayload) => {
      const { code, userId, answer, timeMsec } = payload
      const room = rooms.get(code)
      if (!room || room.status !== 'playing') return
      if (room.answers.has(userId)) return  // already submitted

      const player = room.players.get(userId)
      if (!player) return

      player.submitted = true

      const isCorrect = answer.trim().toLowerCase() === room.currentWord!.word.toLowerCase()
      const points    = calculatePoints(isCorrect, timeMsec, player.streak)

      room.answers.set(userId, { answer, isCorrect, points, timeMsec })

      // Notify everyone of submission progress (not the answer itself)
      io.to(code).emit('player_submitted', {
        userId,
        username: player.username,
        submittedCount: room.answers.size,
        totalPlayers:   room.players.size,
      })

      // End round early if all players submitted
      if (room.answers.size >= room.players.size) {
        if (room.roundTimer) clearTimeout(room.roundTimer)
        setTimeout(() => endRound(io, room), 800)
      }
    })

    // ── Replay word (re-trigger TTS client-side) ─────────────────────────────
    socket.on('replay_word', (payload: { code: string }) => {
      const room = rooms.get(payload.code)
      if (!room || room.status !== 'playing') return
      // Just emit back to the requester so they can replay TTS
      socket.emit('word_replay', { word: room.currentWord!.word })
    })

    // ── Disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      for (const [code, room] of rooms.entries()) {
        for (const [uid, p] of room.players.entries()) {
          if (p.socketId === socket.id) {
            room.players.delete(uid)
            socket.to(code).emit('player_left', { userId: uid, username: p.username })

            // If host left and game is waiting, dissolve room
            if (room.hostSocketId === socket.id && room.status === 'waiting') {
              io.to(code).emit('room_dissolved', { reason: 'Host left the room.' })
              rooms.delete(code)
            }
            break
          }
        }
      }
    })
  })
}
