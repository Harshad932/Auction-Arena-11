# Auction Arena XI (Auction Arena 11)

**Live site:** https://auction-arena-11.pages.dev/

Auction Arena XI (AA11 / Auction Arena 11) is a private multiplayer cricket auction strategy game. Players create custom franchises, compete in a server-authoritative real-time auction using a virtual ₹120 crore purse, build balanced squads, lock an ordered Playing XI, and receive tie-free AI team rankings out of 100. The game is for entertainment and cricket strategy; it has no real-money betting and is not affiliated with IPL, BCCI, ICC, or any official cricket franchise.

## Current status

All core end-to-end game flows are implemented — including single-device auth, private rooms and host controls, dynamic balanced auction pooling, live bidding with smart automation, Playing XI selection with a 10-minute deadline, AI evaluation rankings (with Gemini/Groq/fallback scoring), and automated room cleanup.

## Repository structure

```text
backend/    Express & Socket.IO APIs, Prisma schema/migrations, auction & AI evaluation engines
frontend/   React/Vite app, public pages, lobbies, live auction arena, squad & evaluation UI
```

Detailed product, architecture, API, database planning docs, status notes, and local player seed files are kept locally and excluded from Git.

## Technology

- **Frontend:** React, JavaScript, Vite, Redux Toolkit, RTK Query, React Router, Tailwind CSS, Socket.IO Client
- **Backend:** Node.js, Express, Socket.IO, JWT + HttpOnly refresh cookies, bcryptjs, Helmet, Morgan
- **Database & Coordination:** PostgreSQL with Prisma ORM, Redis (`ioredis`) for rate limiting/coordination
- **AI Evaluation:** Gemini (primary), Groq (fallback #1), deterministic role-based scorer (fallback #2)

## Local development

### Requirements

- Node.js and npm
- PostgreSQL configured through `backend/.env`
- Redis (optional/recommended for distributed rate limiting)

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite serves the frontend at `http://localhost:5173` by default.

### Backend

```bash
cd backend
npm install
```

Copy `.env.example` to `.env`, configure local values, then generate Prisma Client, apply migrations, and start the server:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Health endpoint: `GET http://localhost:5000/api/v1/health`.

Never commit `.env` files, credentials, or API keys. Local seed files and working assets are excluded from Git; production image hosting/CDN still needs configuration.

## Game rules at a glance

- **Accounts:** First name, last name, unique permanent username, email, and password. Single active device session per account (new logins sign out the previous device without closing ongoing rooms). Forgot-password resets verify matching email + username and block reusing the current password.
- **Private rooms:** 2–10 participants joined by room code only, with mandatory host approval and one active room per user.
- **Franchises:** Host selects team name, abbreviation, and colour when creating the room. Admitted participants pick anytime (no setup timer) from **10 unique colours** claimed first come, first served.
- **Player pool:** **240 curated players** (140 Indian, 100 Overseas) across 6 categories (`Marquee` 56, `Batters` 49, `All-rounders` 34, `Wicketkeepers` 21, `Fast Bowlers` 53, `Spinners` 27). Each auction sizes dynamically to **`20 × active teams + 40`** (capped at 240) using balanced role weights (`BAT 26%`, `FB 26%`, `AR 22%`, `WK 13%`, `SPIN 13%`; ~60% IND / 40% OS, prioritizing `Marquee → Fixed → Other`).
- **Category preview & pool drawer:** 5-second randomized pool preview before each category starts, plus an in-game Pool drawer showing overall total/remaining auction counts, total players per category (no per-category remaining counts), and randomized clickable current-category names.
- **Purse & squad limits:** ₹120 Cr virtual purse, **15–20 players** per squad, max **8 overseas** (`India`/`Indian` = Indian; all others = Overseas). Teams finishing under 15 players are disqualified from Playing XI selection and ranking. When all active eligible teams reach 20/20 players, the auction auto-ends.
- **Live bidding:** Server-authoritative **15-second countdown** (resets on every bid) with tiered increments (`+₹5L` < ₹1 Cr, `+₹10L` < ₹2 Cr, `+₹20L` < ₹5 Cr, `+₹25L` < ₹10 Cr, `+₹50L` ≥ ₹10 Cr). Unaffordable/overseas-capped lots auto-skip, ineligible non-leading teams auto-withdraw, manual withdrawal is permanent for the lot, and lots close immediately when zero eligible bidders remain.
- **Voting & host controls:** Category skip lets the current live lot finish before skipping remaining pending lots once all active teams click Done. Closing a room is immediate in the lobby, or requires a **30-second majority vote (>50% YES)** during a live/paused auction (auto-closes if only 1 player remains). Host transfers happen automatically on leave or after a **90-second disconnect grace**, manually via **Make Host**, or via a **30-second majority vote** (non-hosts vote; current host can cancel with **I'm Here**; 2-minute cooldown).
- **Playing XI & AI evaluation:** **10-minute deadline** (valid draft auto-locks; otherwise forfeited). Select **11 players** (max **4 overseas**, distinct **C** & **VC**, and a valid **WK**). Ranked **1–N with zero ties** out of **100**: Batting & Order (30), Bowling (25), Balance (25), C & WK (10), Title Ceiling (10) — evaluated at prime T20 ability on a neutral pitch with no Impact Player rule, ignoring prices, purse, and bench players.
- **Cleanup:** No completed auction history is retained. A **30-minute cleanup window** starts when a room is closed or after all participants leave a completed/evaluated room; abandoned lobbies auto-close after 12 hours and abandoned live rooms after 6 hours.

Use `prd.md` as the V1 product baseline.
