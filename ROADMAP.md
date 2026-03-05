# WordDuel — Development Roadmap

This document outlines planned improvements, features, and known technical debt.
Items are grouped by priority. High-priority items address core functionality gaps;
lower-priority items add polish and reach.

---

## Priority 1 — Word Library Expansion (Critical)

The current word library (308 words) is too small for a meaningful learning tool.
The target is 5,000–8,000 words covering every level of the Australian Curriculum
through to university-level academic vocabulary.

### Target word counts

| Level | Stage | Target | Current |
|---|---|---|---|
| 1 | Foundation (Prep) | 200 | 25 |
| 2 | Year 1-2 | 500 | 30 |
| 3 | Year 3-4 | 600 | 30 |
| 4 | Year 5-6 | 700 | 30 |
| 5 | Year 7-8 | 800 | 30 |
| 6 | Year 9-10 | 800 | 30 |
| 7 | Year 11-12 | 600 | 25 |
| 8 | University | 500 | 25 |
| 9 | Academic (AWL) | 570 | 25 |
| 10 | Expert | 300 | 20 |
| 11 | Scholar | 200 | 20 |
| 12 | Championship | 150 | 18 |

**Word sources to incorporate:**
- Dolch Sight Word List (220 words, levels 1–2)
- Fry Instant Word List (1,000 words, levels 1–5)
- Australian Curriculum spelling lists (ACARA) per year group
- Academic Word List (Coxhead, 570 word families, levels 8–9)
- SAT/GRE high-frequency vocabulary (levels 10–12)
- Scripps National Spelling Bee word lists (level 12)

### Migration to SQLite (required for this scale)

At 5,000+ words, `data/words.json` becomes unwieldy. The plan:

1. Add `tts` field to the existing `Word` model in `prisma/schema.prisma`
2. Write a one-time import script (`scripts/import-words.ts`) to seed all words from JSON into SQLite
3. Update `src/app/api/words/route.ts` to query `prisma.word.findMany()` with weighted random sampling
4. Update `server.js` `getRandomWords()` to query DB instead of the in-memory JSON
5. Delete `data/words.json` once migration is verified

**Benefits over JSON:**
- Random sampling via `ORDER BY RANDOM()` — no full load into memory
- Per-user weighted selection can be done as a single JOIN query against `user_word_stats`
- Words can be added/edited at runtime without restarting the server
- Enables future admin tooling

---

## Priority 2 — Core Gameplay Improvements

### 2a. Hint system improvements
- Currently hints are revealed only on button press
- Add a configurable "auto-hint after N seconds" option in room settings
- Show word definition on the result screen after each round

### 2b. Timer visibility
- The countdown ring is correct but does not show seconds numerically
- Add a numeric countdown inside the ring

### 2c. Mobile UX
- Input box is centred but keyboard can obscure it on small screens
- Use `scrollIntoView` when the input is focused on mobile
- Consider a larger submit button for touch users

### 2d. Spectator mode
- Allow joining a room as a spectator (view-only, no scoring)
- Useful for teachers observing students

### 2e. Reconnection handling
- If a player disconnects mid-game and reconnects within 60 seconds, restore their position and score
- Currently a disconnect counts as a forfeit for that round

---

## Priority 3 — Teacher / Parent Dashboard

A significant use case is supervised classroom or family play. This requires:

### 3a. Class / Group management
- Teachers can create a "class" and add students by username
- Class leaderboard shows only class members
- Teacher can see each student's word history and weak areas

### 3b. Custom word lists
- Teachers can upload a custom word list (CSV or JSON)
- Custom lists can be assigned to a room or student group
- Custom words follow the same format (word, phonetic, definition, tts, sentences)

### 3c. Progress reports
- Per-student report: correct rate by difficulty level, words needing review
- Export to PDF or CSV

### 3d. Homework mode
- Assign a solo practice session as "homework"
- Student completes it; teacher sees completion and score

---

## Priority 4 — Rewards, Cosmetics, and Social Features

The reward system is built around a dual currency:

- **XP** — earned through gameplay, determines player level (currently implemented)
- **Stars** — premium reward points redeemed for cosmetics; earned via milestones, achievements, and sharing

### 4a. Profile Cosmetics (Redeemable with Stars)

All cosmetic items are purely visual — they do not affect gameplay.

#### Profile Images / Avatars

Players cannot upload arbitrary images. Instead, avatars are unlocked by spending Stars or
reaching XP milestones. This keeps the game safe for children.

| Category | How to unlock | Cost |
|---|---|---|
| Starter avatars (animals: cat, dog, owl, penguin…) | Free at registration | — |
| Intermediate avatars (dragon, phoenix, astronaut…) | 50 Stars | 50 |
| Advanced avatars (wizard, knight, space explorer…) | 150 Stars | 150 |
| Animated avatars (sparkling crown, flaming letters…) | Level 10 + 300 Stars | 300 |
| Exclusive event avatars (seasonal: Christmas, CNY…) | Time-limited events only | — |

#### Profile Frames / Borders

Coloured or animated rings around the profile image:

| Frame | Unlock condition |
|---|---|
| Silver | Level 5 |
| Gold | Level 10 |
| Diamond (animated) | Level 20 or 500 Stars |
| Champion (trophy animation) | Win 10 multiplayer games |
| Rainbow | 30-day login streak |

#### Nameplate Colour

The colour of a player's username in-game and on the leaderboard:

| Colour | Unlock condition |
|---|---|
| White | Default |
| Blue | Level 3 |
| Green | 50 correct answers total |
| Purple | Level 8 |
| Gold | Level 15 or Top 10 on leaderboard |
| Red | Win a game on difficulty Lv10+ |

#### Title / Badge

A short label displayed below the username (player chooses one active title):

| Title | Unlock condition |
|---|---|
| Speller | Complete 1 solo game |
| Bookworm | Complete 10 solo games |
| Speed Demon | Answer correctly in under 3 seconds |
| Streak King/Queen | 15-word correct streak |
| Champion | Win 10 multiplayer games |
| Word Wizard | See 1,000 unique words |
| Scholar | 90%+ accuracy over 100 rounds |
| Undefeated | Win 5 games in a row |
| Night Owl | Play after midnight (local time) |

### 4b. Earning Stars

Stars are the redemption currency. They are earned (never purchased) to keep the game
accessible:

| Action | Stars earned |
|---|---|
| Win a multiplayer game | 10 |
| Perfect solo game (100% accuracy) | 15 |
| First time completing each difficulty level | 20 |
| Daily login (once per day) | 2 |
| 7-day login streak | 15 bonus |
| Share a score card (verified share) | 5 |
| Achieve a new personal best solo score | 8 |
| Complete a daily challenge | 10 |
| Earn a new achievement | 5–25 depending on difficulty |

### 4c. Score Share Card (Viral / Promotional)

After completing a solo game or multiplayer game, players can tap **Share Result** to generate
a shareable image card. The card is rendered client-side using the HTML Canvas API (no server
required) and can be downloaded or shared directly via the Web Share API on mobile.

**Card contents:**
- WordDuel logo and branding
- Player username and avatar
- Score, accuracy percentage, difficulty level
- Top 3 words they spelled correctly (or hardest word they got right)
- "Can you beat me?" call-to-action with the game URL
- Generated timestamp and player level

**Implementation plan:**
1. `src/lib/shareCard.ts` — Canvas drawing utility
2. Renders to a 1200×630 PNG (Open Graph image size, works for WhatsApp, Instagram Stories)
3. Uses `navigator.share()` on mobile (iOS/Android) with fallback to download link on desktop
4. Verified share (user actually tapped Share, not just opened the dialog) awards 5 Stars

**Variants:**
- Solo result card: score, accuracy, best streak
- Multiplayer winner card: "I won against X players!"
- Weekly recap card: words learned this week, levels played
- Milestone card: "I just reached Level 10 on WordDuel!"

### 4d. Friends and Social Graph

- Add friends by username or via a short invite link
- Friends-only leaderboard tab (see only friends' rankings)
- Quick-invite: send a friend a room join link via Share API
- "Challenge" button on leaderboard: sends a direct challenge to a specific player

### 4e. Achievements Expansion

Current achievements: `champion` (first win).

Planned achievements and Star rewards:

| Achievement | Trigger | Stars |
|---|---|---|
| First Spell | Complete first solo game | 5 |
| Perfect Round | 100% accuracy in a solo game | 15 |
| Speed Demon | Answer correctly in under 3 seconds | 10 |
| Comeback Kid | Win multiplayer from last place | 20 |
| Streak Master | 10-word correct streak | 10 |
| Level 10 | Reach level 10 | 25 |
| Word Collector | See 500 unique words | 20 |
| Scholar | Attempt difficulty Lv12 words | 15 |
| Dedicated | 30-day login streak | 25 |
| Socialite | Play with 5 different opponents | 10 |
| Mentor | Invite a friend who completes a game | 15 |
| Sharer | Share a score card | 5 |
| Perfectionist | 100% accuracy 3 games in a row | 30 |

### 4f. Unlockable Privileges (XP / Level Gated)

Some features are locked until a player reaches a certain level. This rewards progression
and gives experienced players additional tools:

| Feature | Unlock level | Rationale |
|---|---|---|
| Create custom word lists | Level 5 | Prevents spam from new accounts |
| Create private tournaments | Level 8 | Requires understanding of the game |
| Access full word history & stats | Level 3 | Encourages early engagement |
| Set vanity room code (e.g. FAMILY) | Level 10 | Prestige feature |
| Access difficulty Lv11–12 | Level 7 | Ensures readiness for hard content |
| Export personal word stats (CSV) | Level 5 | Useful for teachers/parents |

### 4g. Daily Challenge

- One new word set per day (5 words), same for all players globally
- 24-hour leaderboard for that day
- Streak counter for consecutive daily completions
- Completing the daily challenge earns double Stars on that day
- Missed days reset the daily streak (but not the main XP streak)

---

## Priority 5 — Audio and Accessibility

### 5a. Better TTS voices
- Web Speech API voice quality varies by browser and OS
- Investigate a server-side TTS option (e.g., pre-generate MP3 files for each word) as a fallback
- Allow users to choose between available system voices

### 5b. Playback speed control
- Some students need words spoken more slowly
- Add a "slow" button that repeats the word at 0.7× rate

### 5c. Accessibility
- Ensure all interactive elements are keyboard-navigable
- Add ARIA labels to the timer, player list, and score displays
- Support system dark/light mode preference

---

## Priority 6 — Public Deployment (Internet)

The goal is to make WordDuel accessible at a public URL (e.g. `wordduel.app`) so anyone
can play from anywhere — not just on the same home WiFi.

### Why public deployment requires extra work

The current dev setup (`npm run dev`) runs a single Node.js process on a local machine.
For a public site this is not sufficient because:

- The machine needs a fixed public IP address or a domain name
- HTTP traffic must be protected with HTTPS (browsers block microphone / audio APIs on plain HTTP)
- The server must stay running 24/7, survive crashes, and restart automatically
- SQLite cannot handle concurrent writes at scale — PostgreSQL is needed
- Socket.io needs special handling behind a reverse proxy (sticky sessions or Redis adapter)

### 6a. Choose a hosting provider

Recommended options by budget and complexity:

| Option | Cost | Difficulty | Best for |
|---|---|---|---|
| **Railway** (recommended first step) | ~$5–10/month | Low — deploy from GitHub in minutes | Getting online fast, automatic HTTPS |
| **Render** | Free tier + $7/month | Low | Similar to Railway, easy SSL |
| **Hetzner VPS** (CX22) | ~€4/month | Medium — manual setup | Best value, full control |
| **DigitalOcean Droplet** | $6/month | Medium | Good documentation, reliable |
| **AWS / GCP / Azure** | Variable | High | Scale later if needed |

**Recommended path:** Start on Railway or Render to get online quickly. Migrate to a VPS
(Hetzner / DigitalOcean) once traffic justifies it.

### 6b. Domain name

1. Register a domain (e.g. `wordduel.app`, `spellduel.com`) via Namecheap, Cloudflare, or Google Domains — typically $10–15/year
2. Point the domain's DNS A record to the server IP
3. HTTPS is handled automatically by Railway/Render, or via Certbot (Let's Encrypt) on a VPS

### 6c. Database — switch SQLite to PostgreSQL

SQLite is a file on disk. It does not work well when multiple processes write to it simultaneously,
and most cloud platforms do not support persistent file storage.

**Migration steps:**
1. Provision a PostgreSQL database (Railway, Render, Supabase, or Neon all offer free tiers)
2. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`
3. Change `DATABASE_URL` in environment variables to the Postgres connection string
4. Run `npx prisma migrate deploy` — Prisma regenerates all tables in Postgres automatically
5. Re-seed the word library into the new database

This change requires no modifications to application code — only the schema provider and the
environment variable change.

### 6d. Environment variables in production

All secrets must be set as environment variables on the hosting platform (never committed to git):

| Variable | Value |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | `https://yourdomain.com` |
| `NEXTAUTH_SECRET` | A long random string (generate with `openssl rand -base64 32`) |
| `NODE_ENV` | `production` |
| `PORT` | Set by the platform automatically (usually 3000 or 8080) |

### 6e. Reverse proxy and HTTPS (VPS only)

If deploying to a bare VPS (Hetzner, DigitalOcean):

1. Install Nginx as a reverse proxy in front of the Node.js server
2. Use Certbot to obtain a free Let's Encrypt TLS certificate
3. Configure Nginx to forward HTTP→HTTPS and proxy WebSocket connections (required for Socket.io)

```nginx
# Key Socket.io config in Nginx
location /api/socketio {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

### 6f. Process management (VPS only)

On a VPS, the Node.js server must restart automatically after crashes or reboots:

- Use **PM2**: `pm2 start server.js --name wordduel && pm2 save && pm2 startup`
- Or use a **systemd** service file
- Railway and Render handle this automatically

### 6g. Socket.io at scale — Redis adapter

By default Socket.io events are only shared within a single Node.js process.
If the app ever runs on more than one server instance (horizontal scaling), a Redis adapter
is required so that events in one process are broadcast to players connected to another.

```
npm install @socket.io/redis-adapter ioredis
```

This is not required for a single-server deployment.

### 6h. Authentication improvements

- Add OAuth sign-in (Google, Apple) — essential for mobile users who dislike passwords
- Email verification on registration
- Password reset via email (requires an email provider: Resend, SendGrid, or AWS SES)
- Session expiry and "remember me" option

### 6c. Performance and reliability

- Cache leaderboard queries in memory (invalidate on new score submission) — reduces DB reads
- Paginate leaderboard (currently loads all records into memory)
- Add a health check endpoint at `/api/health` for uptime monitoring
- Set up uptime monitoring (UptimeRobot is free)

### 6d. Security hardening

- Rate limiting on all API routes and Socket.io events (use `express-rate-limit` or equivalent)
- Validate all Socket.io event payloads server-side (currently trusted blindly)
- Set HTTP security headers (Content-Security-Policy, X-Frame-Options) via Next.js config
- Prevent brute-force login attacks

### 6e. CI/CD — automatic deployment

Connect the GitHub repository to Railway or Render so that every push to `main` automatically
deploys a new version:

1. Push code to GitHub
2. Railway/Render detects the push, runs `npm run build`, restarts the server
3. Zero-downtime deploys (platform-managed)

For a VPS, set up a GitHub Action that SSHes into the server and runs `git pull && npm run build && pm2 restart wordduel`.

### 6f. Monitoring

- Structured server-side logging: replace all `console.error` with a proper logger (e.g. `pino`)
- Error tracking: integrate Sentry (free tier) to catch runtime errors in production
- Health check endpoint: `/api/health` returns `{ status: "ok", db: "connected" }`
- Uptime monitoring: UptimeRobot or Better Uptime (free) alerts via email/Telegram if site goes down

### Deployment Checklist

Before going live:

- [ ] Domain registered and DNS configured
- [ ] PostgreSQL database provisioned
- [ ] All environment variables set on hosting platform
- [ ] `NEXTAUTH_URL` set to the public HTTPS domain
- [ ] `npm run build` succeeds with no TypeScript errors
- [ ] HTTPS working (padlock in browser)
- [ ] Socket.io connection works over WSS (WebSocket Secure)
- [ ] TTS audio works (requires HTTPS — blocked on plain HTTP)
- [ ] Registration and login work
- [ ] Solo game completes and saves score
- [ ] Multiplayer room create/join/play works end-to-end
- [ ] Leaderboard populates correctly
- [ ] Mobile (iOS Safari, Android Chrome) tested

---

## Known Technical Debt

| Item | Location | Notes |
|---|---|---|
| `PrismaClient` instantiated per request in `server.js` | `server.js` lines 41, 163, 236, 267 | Should use a shared singleton like `src/lib/prisma.ts` |
| `Word` model in Prisma not used at runtime | `prisma/schema.prisma` | Words come from JSON; schema has a `Word` model that is unused — resolve when migrating to DB words |
| `difficulty` comment says `1–6` in schema | `prisma/schema.prisma` line 36 | Should say `1–12` after expansion |
| `UserWordStat.word` stores the word string, not a foreign key | `prisma/schema.prisma` | Will need a foreign key to `Word.word` once words are in DB |
| `DIFFICULTY_LABELS` error message in `server.js` | `server.js` line 221 | Still lists only 6 difficulty names; update after DB migration |
| No input validation on socket events | `server.js` | `submit_answer`, `create_room`, `join_room` trust all incoming data |
| Session storage used to pass room state across page navigation | `room/page.tsx`, `room/[code]/page.tsx` | Brittle; prefer URL params or a proper state store |

---

## Version History

| Version | Date | Summary |
|---|---|---|
| 0.1.0 | 2026-03 | Initial build: solo + multiplayer, auth, leaderboard, 12-level word library, personalised word selection, sound effects, iOS audio fix |
