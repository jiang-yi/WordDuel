# WordDuel

Real-time multiplayer spelling competition game for students, built with Next.js, Socket.io, and Prisma.

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [User Guide](#user-guide)
3. [Architecture](#architecture)
4. [Scoring System](#scoring-system)
5. [Word Library](#word-library)
6. [Roadmap](#roadmap)

---

## Quick Start

### Prerequisites

- Node.js 18+
- npm

### Install & Run

```bash
cd WordDuel
npm install
npm run db:push        # initialise SQLite database
npm run dev            # start on http://localhost:3000
```

### LAN Access (other devices on same WiFi)

```bash
# In .env.local, change:
NEXTAUTH_URL=http://192.168.x.x:3000   # your machine's LAN IP

# Then visit http://192.168.x.x:3000 on any device
```

### Environment Variables

Create `.env.local` in the project root:

```
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=any-random-string-here
DATABASE_URL=file:./dev.db
```

---

## User Guide

### Creating an Account

1. Click **Sign In** in the top-right corner
2. Select **Register**
3. Choose a username, enter your email and password
4. You are now logged in and your scores will be saved

### Solo Practice

**Solo Practice** lets you practice spelling at your own pace without other players.

1. From the Home page, click **Solo Practice**
2. Choose a **difficulty level** (Lv1–Lv12)
3. Choose the **number of rounds** (5, 10, or 15)
4. Click **Start Game**

**During a round:**
- The word is spoken aloud automatically
- Click the speaker button to hear it again
- Click the sentences button to hear hint sentences
- Type your spelling in the box
- Press **Enter** or click the send button to submit
- You have **30 seconds** per word

**After the game:**
- See your total score, correct/incorrect breakdown, and per-word results
- Your best score is saved to the Solo leaderboard

### Multiplayer — Create a Room

1. Click **Create Room** on the Home page
2. Choose difficulty and number of rounds
3. Click **Create Room**
4. Share the **6-character room code** with friends
5. Wait for players to join, then click **Start Game**

### Multiplayer — Join a Room

1. Click **Join Room** on the Home page
2. Enter the **6-character room code** given by the host
3. Click **Join Room**
4. Wait for the host to start the game

### During a Multiplayer Game

- All players hear the same word at the same time
- The progress bar at the top shows how many players have submitted
- Points are awarded live after each round
- Scores update on the leaderboard after every round

### Leaderboard

Three tabs are available:
- **All-Time** — ranked by total multiplayer score
- **This Week** — ranked by score in the last 7 days
- **Solo Best** — ranked by best single solo game score

### Profile Page

Your profile shows:
- Current level and XP progress
- Total games played and wins
- Achievements earned

---

## Architecture

### Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), React 18, Tailwind CSS |
| Real-time | Socket.io 4 |
| Backend API | Next.js Route Handlers |
| Database | SQLite via Prisma ORM |
| Auth | NextAuth v4 (credentials provider) |
| Audio | Web Speech API (TTS) + Web Audio API (sound effects) |
| Server | Custom Node.js HTTP server (`server.js`) |

### Project Structure

```
WordDuel/
├── server.js                  # Custom server: Next.js + Socket.io
├── data/
│   └── words.json             # Word library (308 words, 12 difficulty levels)
├── prisma/
│   └── schema.prisma          # Database schema
├── src/
│   ├── app/
│   │   ├── page.tsx           # Home page
│   │   ├── leaderboard/       # Leaderboard page
│   │   ├── profile/           # User profile page
│   │   ├── play/
│   │   │   ├── solo/          # Solo practice game
│   │   │   └── room/
│   │   │       ├── page.tsx   # Create/join room UI
│   │   │       └── [code]/    # Active multiplayer game room
│   │   └── api/
│   │       ├── words/         # Word selection API (weighted per-user)
│   │       ├── score/         # Score submission + word stat update
│   │       ├── leaderboard/   # Leaderboard query API
│   │       └── auth/          # NextAuth endpoints
│   ├── components/
│   │   └── game/
│   │       ├── WordPlayer.tsx    # TTS speaker + hint sentences
│   │       ├── SpellingInput.tsx # Answer input (no autocorrect)
│   │       ├── Timer.tsx         # Countdown ring
│   │       ├── PlayerList.tsx    # Live player scores
│   │       └── RoundResult.tsx   # Per-round result card
│   ├── lib/
│   │   ├── scoring.ts         # Point calculation logic
│   │   ├── sounds.ts          # Web Audio sound effects
│   │   ├── socket-client.ts   # Socket.io client singleton
│   │   └── prisma.ts          # Prisma client singleton
│   └── types/
│       └── index.ts           # Shared TypeScript types
```

### Database Schema

```
User
  - id, username, email, passwordHash
  - level, xp, totalGames, totalWins
  - soloGames, bestSoloScore
  - streak, lastPlayedAt

UserWordStat             ← per-user word performance
  - userId, word
  - correctCount, wrongCount, lastSeenAt

GameSession              ← one per multiplayer room
  - roomCode, mode, status
  - difficulty, roundCount, hostId

GamePlayer               ← one per player per session
  - sessionId, userId, score, rank

GameRound                ← one per round per session
  - sessionId, wordId, roundNumber

GameAnswer               ← one per player per round
  - roundId, playerId, answer, isCorrect, timeMsec, points

Achievement
  - userId, type, earnedAt
```

### Real-time Event Flow (Multiplayer)

```
Client                          Server (Socket.io)
------                          ------------------
create_room  ─────────────────> allocate room, save to DB
             <─────────────────  room_created (code, players)

join_room    ─────────────────>
             <─────────────────  room_joined  (players, difficulty)
             <─────────────────  player_joined (broadcast)

start_game   ─────────────────> (host only)
             <─────────────────  game_started
             <─────────────────  round_start  (word, sentences, tts)

submit_answer ────────────────>
             <─────────────────  player_submitted (progress)
             <─────────────────  round_end  (answers, scores)
                                 [repeat for each round]
             <─────────────────  game_end  (finalScores, winner)
```

### Personalised Word Selection

When a logged-in user requests words, `/api/words` applies weighted random selection:

| Word status | Weight |
|---|---|
| Never seen | 10 |
| Has wrong answers | 10 + wrongCount × 8 |
| Only correct answers | max(1, 6 - correctCount) |

Words answered correctly many times gradually fade out; words answered wrong appear more frequently.

---

## Scoring System

### Per-round Points

| Outcome | Points |
|---|---|
| Wrong answer | -1 |
| Correct, but slow (>20 s) | 1 |
| Correct and fast | 100 + time bonus + streak bonus |
| First player correct (multiplayer) | +1 bonus |

**Time bonus:** `floor((30000 - timeMsec) / 1000) × 3`
Max time bonus = 90 points (answer in 0 seconds)

**Streak bonus:** `streak × 10`, capped at 50
Streak resets on any wrong answer

### XP and Levels

- At game end: `XP = floor(score / 10) + 50 (winner) or 10 (others)`
- Level up: every 200 XP

### Rank Titles

| Level | Title |
|---|---|
| 1 | Caterpillar |
| 2 | Frog |
| 3 | Owl |
| 4 | Eagle |
| 5 | Dragon |
| 6+ | Spell Master |

---

## Word Library

### Current State

308 words across 12 difficulty levels, based on the Australian Curriculum:

| Level | Label | Curriculum Stage | Words |
|---|---|---|---|
| 1 | Foundation | Prep / Foundation | 25 |
| 2 | Year 1-2 | Year 1–2 | 30 |
| 3 | Year 3-4 | Year 3–4 | 30 |
| 4 | Year 5-6 | Year 5–6 | 30 |
| 5 | Year 7-8 | Year 7–8 | 30 |
| 6 | Year 9-10 | Year 9–10 | 30 |
| 7 | Year 11-12 | Year 11–12 | 25 |
| 8 | University | University / AWL | 25 |
| 9 | Academic | Academic Word List | 25 |
| 10 | Expert | Advanced Academic | 20 |
| 11 | Scholar | Specialist / Literary | 20 |
| 12 | Championship | Competition / Rare | 18 |

Each word entry contains:
- `word` — the spelling
- `difficulty` — 1–12
- `phonetic` — pronunciation guide
- `definition` — plain-English meaning
- `tts` — a natural sentence containing the word (spoken after the word)
- `sentences` — two paraphrase hint sentences shown on request

### Word Format (JSON)

```json
{
  "word": "necessary",
  "difficulty": 3,
  "phonetic": "NES-uh-ser-ee",
  "definition": "needed or required",
  "tts": "It is necessary to wear a seatbelt in the car.",
  "sentences": [
    "Something you must have or do.",
    "Without this, something cannot happen or work."
  ]
}
```

---

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for the full development plan.

Key upcoming areas:

1. **Word library** — expand from 308 to 5,000+ words (migrate to SQLite)
2. **Rewards system** — Stars currency, redeemable avatars, profile frames, title badges, level-gated privileges
3. **Score share card** — Canvas-rendered image for WhatsApp/Instagram/WeChat sharing
4. **Teacher dashboard** — class management, custom word lists, homework mode, progress reports
5. **Daily challenge** — global daily word set, streak rewards
6. **Public deployment** — domain + HTTPS + PostgreSQL + Railway/VPS, so anyone can play from anywhere
