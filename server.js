/**
 * WordDuel — Custom Next.js + Socket.io server
 * Run: npm run dev  (which calls: node server.js)
 */
'use strict'

const { createServer } = require('http')
const { parse }        = require('url')
const next             = require('next')
const { Server }       = require('socket.io')
const allWords         = require('./data/words.json')

const dev  = process.env.NODE_ENV !== 'production'
const port = parseInt(process.env.PORT || '3000', 10)

// ── Scoring constants ────────────────────────────────────────────────────────

const ROUND_TIME_MS    = 30_000
const SLOW_THRESHOLD_MS = 20_000

function calculatePoints(isCorrect, timeMsec, streak) {
  if (!isCorrect) return -1
  if (timeMsec > SLOW_THRESHOLD_MS) return 1
  const timeBonus   = Math.max(0, Math.floor((ROUND_TIME_MS - timeMsec) / 1000) * 3)
  const streakBonus = Math.min(streak * 10, 50)
  return 100 + timeBonus + streakBonus
}

function xpFromScore(score, isWinner) {
  return Math.floor(score / 10) + (isWinner ? 50 : 10)
}

function levelFromXp(xp) {
  return Math.floor(xp / 200) + 1
}

// ── Word stat helper ─────────────────────────────────────────────────────────

async function updateWordStats(entries) {
  try {
    const { PrismaClient } = require('@prisma/client')
    const prisma = new PrismaClient()
    for (const { userId, word, isCorrect } of entries) {
      await prisma.userWordStat.upsert({
        where:  { userId_word: { userId, word } },
        update: {
          correctCount: isCorrect ? { increment: 1 } : undefined,
          wrongCount:  !isCorrect ? { increment: 1 } : undefined,
          lastSeenAt:  new Date(),
        },
        create: { userId, word, correctCount: isCorrect ? 1 : 0, wrongCount: isCorrect ? 0 : 1 },
      })
    }
    await prisma.$disconnect()
  } catch (e) {
    console.error('[wordStats]', e.message)
  }
}

// ── Word utilities ───────────────────────────────────────────────────────────

function getRandomWords(difficulty, count) {
  const pool = allWords.filter(w => w.difficulty === difficulty)
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, Math.min(count, shuffled.length)).map((w, i) => ({
    id: `${difficulty}-${i}`,
    ...w,
  }))
}

// ── Room registry ────────────────────────────────────────────────────────────

/** @type {Map<string, import('./src/types').Room & { wordList: any[] }>} */
const rooms = new Map()

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return rooms.has(code) ? generateCode() : code
}

function toPublic(p) {
  return { userId: p.userId, username: p.username, score: p.score, streak: p.streak, submitted: !!p.submitted }
}

// ── Round lifecycle ──────────────────────────────────────────────────────────

function startRound(io, room) {
  const word = room.currentWord
  room.roundStartTime = Date.now()
  room.answers.clear()
  for (const p of room.players.values()) p.submitted = false

  io.to(room.code).emit('round_start', {
    roundNumber: room.currentRound,
    totalRounds: room.roundCount,
    word:        word.word,
    phonetic:    word.phonetic,
    definition:  word.definition,
    tts:         word.tts,
    sentences:   word.sentences,
    difficulty:  word.difficulty,
  })

  room.roundTimer = setTimeout(() => endRound(io, room), ROUND_TIME_MS + 2000)
}

function endRound(io, room) {
  if (room.roundTimer) clearTimeout(room.roundTimer)

  const word = room.currentWord
  const playerAnswers = []

  for (const player of room.players.values()) {
    const ans = room.answers.get(player.userId) ?? { answer: '', isCorrect: false, points: 0, timeMsec: ROUND_TIME_MS }
    room.answers.set(player.userId, ans)
    player.score += ans.points
    player.streak = ans.isCorrect ? player.streak + 1 : 0
    playerAnswers.push({ userId: player.userId, username: player.username, ...ans })
  }

  // +1 bonus for the first player to answer correctly
  const firstCorrect = playerAnswers
    .filter(a => a.isCorrect)
    .sort((a, b) => a.timeMsec - b.timeMsec)[0]
  if (firstCorrect) {
    const p = room.players.get(firstCorrect.userId)
    if (p) p.score += 1
    firstCorrect.points += 1
  }

  const scores = [...room.players.values()].map(toPublic).sort((a, b) => b.score - a.score)
  io.to(room.code).emit('round_end', { correctWord: word.word, answers: playerAnswers, scores })

  // Update per-user word stats asynchronously
  updateWordStats(playerAnswers.map(a => ({ userId: a.userId, word: word.word, isCorrect: a.isCorrect })))

  // Advance after pause
  setTimeout(() => {
    if (room.status !== 'playing') return
    room.currentRound += 1
    if (room.currentRound > room.roundCount) {
      endGame(io, room)
    } else {
      room.currentWord = room.wordList[room.currentRound - 1]
      startRound(io, room)
    }
  }, 4500)
}

async function endGame(io, room) {
  room.status = 'finished'
  const sorted = [...room.players.values()].sort((a, b) => b.score - a.score)
  sorted.forEach((p, i) => { p.rank = i + 1 })

  const finalScores = sorted.map(toPublic)
  const winner      = sorted[0] ?? null
  io.to(room.code).emit('game_end', { finalScores, winner: winner ? toPublic(winner) : null })

  // Persist to DB
  try {
    const { PrismaClient } = require('@prisma/client')
    const prisma = new PrismaClient()

    const session = await prisma.gameSession.findUnique({ where: { roomCode: room.code } })
    if (session) {
      await prisma.gameSession.update({ where: { id: session.id }, data: { status: 'finished', finishedAt: new Date() } })

      for (let i = 0; i < sorted.length; i++) {
        const p = sorted[i]
        const isWinner = i === 0
        const xp = xpFromScore(p.score, isWinner)

        await prisma.gamePlayer.updateMany({
          where: { sessionId: session.id, userId: p.userId },
          data:  { score: p.score, rank: p.rank },
        })

        const user = await prisma.user.findUnique({ where: { id: p.userId } })
        if (user) {
          const newXp    = user.xp + xp
          const newLevel = levelFromXp(newXp)
          await prisma.user.update({
            where: { id: p.userId },
            data: {
              xp:          newXp,
              level:       newLevel,
              totalGames:  { increment: 1 },
              ...(isWinner ? { totalWins: { increment: 1 } } : {}),
              lastPlayedAt: new Date(),
            },
          })
        }

        // Champion achievement
        if (isWinner) {
          const exists = await prisma.achievement.findFirst({ where: { userId: p.userId, type: 'champion' } })
          if (!exists) await prisma.achievement.create({ data: { userId: p.userId, type: 'champion' } })
        }
      }
    }
    await prisma.$disconnect()
  } catch (e) {
    console.error('[game] endGame DB error:', e.message)
  }

  rooms.delete(room.code)
}

// ── Socket.io handler registration ──────────────────────────────────────────

function registerHandlers(io) {
  io.on('connection', (socket) => {

    // ── Create room ──────────────────────────────────────────────────────────
    socket.on('create_room', async ({ userId, username, difficulty, roundCount }) => {
      const wordList = getRandomWords(difficulty, roundCount)
      if (wordList.length < roundCount) {
        socket.emit('error', { message: `Not enough ${['','Beginner','Elementary','Intermediate','Advanced','Expert','Championship'][difficulty]} words. Try fewer rounds.` })
        return
      }

      const code = generateCode()
      const room = {
        code, hostSocketId: socket.id, sessionId: '',
        difficulty, roundCount, currentRound: 1,
        status: 'waiting',
        players: new Map([[userId, { socketId: socket.id, userId, username, score: 0, streak: 0 }]]),
        answers: new Map(),
        wordList,
        currentWord: wordList[0],
      }

      try {
        const { PrismaClient } = require('@prisma/client')
        const prisma = new PrismaClient()
        const session = await prisma.gameSession.create({
          data: { roomCode: code, mode: 'multi', difficulty, roundCount, hostId: userId },
        })
        room.sessionId = session.id
        await prisma.gamePlayer.create({ data: { sessionId: session.id, userId } })
        await prisma.$disconnect()
      } catch (e) { console.error('[create_room]', e.message) }

      rooms.set(code, room)
      socket.join(code)
      socket.emit('room_created', {
        code,
        players: [toPublic(room.players.get(userId))],
        difficulty, roundCount,
      })
    })

    // ── Join room ────────────────────────────────────────────────────────────
    socket.on('join_room', async ({ code, userId, username }) => {
      const room = rooms.get(code)
      if (!room)                    { socket.emit('error', { message: 'Room not found.' });             return }
      if (room.status !== 'waiting'){ socket.emit('error', { message: 'Game already started.' });        return }
      if (room.players.size >= 8)   { socket.emit('error', { message: 'Room full (max 8 players).' }); return }

      room.players.set(userId, { socketId: socket.id, userId, username, score: 0, streak: 0 })
      socket.join(code)

      try {
        const { PrismaClient } = require('@prisma/client')
        const prisma = new PrismaClient()
        const session = await prisma.gameSession.findUnique({ where: { roomCode: code } })
        if (session) await prisma.gamePlayer.create({ data: { sessionId: session.id, userId } })
        await prisma.$disconnect()
      } catch (e) { console.error('[join_room]', e.message) }

      const players = [...room.players.values()].map(toPublic)
      socket.emit('room_joined', { code, players, difficulty: room.difficulty, roundCount: room.roundCount })
      socket.to(code).emit('player_joined', { player: toPublic(room.players.get(userId)) })
    })

    // ── Start game ───────────────────────────────────────────────────────────
    socket.on('start_game', ({ code }) => {
      const room = rooms.get(code)
      if (!room)                           { socket.emit('error', { message: 'Room not found.' });          return }
      if (room.hostSocketId !== socket.id) { socket.emit('error', { message: 'Only the host can start.' }); return }

      room.status = 'playing'
      room.currentRound = 1
      room.currentWord  = room.wordList[0]

      io.to(code).emit('game_started', { totalRounds: room.roundCount })
      setTimeout(() => startRound(io, room), 1500)
    })

    // ── Submit answer ────────────────────────────────────────────────────────
    socket.on('submit_answer', ({ code, userId, answer, timeMsec }) => {
      const room = rooms.get(code)
      if (!room || room.status !== 'playing') return
      if (room.answers.has(userId))           return  // already submitted

      const player = room.players.get(userId)
      if (!player) return

      player.submitted = true
      const isCorrect = answer.trim().toLowerCase() === room.currentWord.word.toLowerCase()
      const points    = calculatePoints(isCorrect, timeMsec, player.streak)
      room.answers.set(userId, { answer, isCorrect, points, timeMsec })

      io.to(code).emit('player_submitted', {
        userId, username: player.username,
        submittedCount: room.answers.size,
        totalPlayers:   room.players.size,
      })

      if (room.answers.size >= room.players.size) {
        if (room.roundTimer) clearTimeout(room.roundTimer)
        setTimeout(() => endRound(io, room), 800)
      }
    })

    // ── Replay word ──────────────────────────────────────────────────────────
    socket.on('replay_word', ({ code }) => {
      const room = rooms.get(code)
      if (!room || room.status !== 'playing') return
      socket.emit('word_replay', { word: room.currentWord.word, phonetic: room.currentWord.phonetic })
    })

    // ── Disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      for (const [code, room] of rooms.entries()) {
        for (const [uid, p] of room.players.entries()) {
          if (p.socketId === socket.id) {
            // If game is in progress, count as a failed round
            if (room.status === 'playing') {
              if (!room.answers.has(uid)) {
                room.answers.set(uid, { answer: '', isCorrect: false, points: -1, timeMsec: ROUND_TIME_MS })
                p.score -= 1
                p.streak = 0
              }
            }

            room.players.delete(uid)
            socket.to(code).emit('player_left', { userId: uid, username: p.username })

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

// ── Boot ─────────────────────────────────────────────────────────────────────

const app    = next({ dev })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res, parse(req.url, true)))

  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    path: '/api/socketio',
  })

  registerHandlers(io)

  httpServer.listen(port, () => {
    console.log(`\n  ⚔️  WordDuel ready → http://localhost:${port}\n`)
  })
})
