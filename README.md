# Auction Arena XI

Auction Arena XI (AA11) is a private multiplayer cricket auction game. Players create franchises, compete in a real-time auction using a virtual ₹120 crore purse, build squads and select a Playing XI. The game is for entertainment and cricket strategy; it has no real-money betting and is not affiliated with IPL, BCCI, ICC or any official cricket franchise.

## Current status

The repository includes the main product flows for authentication, private rooms and host-approved joining, franchise setup, live auctions, squad management, Playing XI selection and post-auction results. See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the current implementation snapshot, remaining work and recommended next steps.

The full player dataset and licensed production portraits still need to be curated/imported. The evaluation flow is present, while the scoring/provider integration and end-to-end/concurrency verification remain outstanding.

## Repository structure

```text
backend/    Express and Socket.IO APIs, Prisma schema and migrations
frontend/   React/Vite app, auction and squad UI, styles and assets
```

Detailed product, architecture, API and database planning documents are kept locally and excluded from Git. `PROJECT_STATUS.md` is the tracked handoff summary.

## Technology

- Frontend: React, JavaScript, Vite, Redux Toolkit, RTK Query, Tailwind CSS
- Backend: Node.js, Express, Socket.IO
- Database: PostgreSQL with Prisma
- Supporting packages include Redis and BullMQ for coordination and background work

## Local development

### Requirements

- Node.js and npm
- PostgreSQL configured through backend environment variables
- Redis where required by the configured real-time/background services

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

Copy `.env.example` to `.env`, configure local values, then generate Prisma Client, apply migrations and start the server:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

The health endpoint is `GET http://localhost:5000/api/v1/health`.

Never commit `.env` files, credentials or secret keys. Player image files and local working assets are excluded from Git; production image hosting still needs configuration.

## Game rules at a glance

- Private rooms support 2–10 participants and require host approval to join.
- Each franchise starts with ₹120 crore.
- Squads contain 15–20 players, with at most 8 overseas players.
- A Playing XI has exactly 11 purchased players and at most 4 overseas players.
- Live bidding is server-authoritative and uses a 15-second bidding countdown.
- The V1 game has no real-money betting and does not retain completed auction history.

Use the PRD as the source of truth for game rules and update `PROJECT_STATUS.md` when a major feature is completed.
