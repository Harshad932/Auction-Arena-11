# Auction Arena XI

Auction Arena XI (AA11) is a multiplayer cricket auction strategy game in development. Players create private rooms, build franchises with a virtual purse, bid on players, and select a Playing XI. The planned V1 includes AI-assisted team evaluation and a final leaderboard.

AA11 is designed for entertainment and cricket strategy. It does not involve real-money betting and is not affiliated with or endorsed by IPL, BCCI, ICC, or any official cricket franchise.

## Project status

The project is at an early implementation stage. The public homepage and a simulated auction preview are implemented. Login/signup pages are placeholders; backend product APIs, database models, authentication, rooms, live auction, squad management, results, and AI evaluation are not implemented yet.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the current implementation snapshot, V1 rules, technical direction, known decisions, and AI handoff guidance.

## Repository structure

```text
backend/    Express and Socket.IO application foundation; Prisma schema
frontend/   React/Vite application, homepage, styling, and static assets
```

Product requirements and detailed planning documents are maintained locally in the project workspace. See the status document for their names and descriptions.

## Technology direction

- Frontend: React, JavaScript, Vite, Redux Toolkit, RTK Query, Tailwind CSS
- Backend: Node.js, Express, Socket.IO
- Planned persistence: PostgreSQL with Prisma
- Planned coordination and jobs: Redis and BullMQ

The backend and database technologies are currently foundation/scaffolding only; the listed V1 product workflows are not yet available.

## Local development

### Prerequisites

- Node.js and npm
- PostgreSQL and Redis are part of the planned full stack; the current homepage can be run independently.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite serves the frontend at `http://localhost:5173` by default.

### Backend foundation

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure the values for your local environment. Then start the development server:

```bash
npm run dev
```

The current backend health endpoint is `GET http://localhost:5000/api/v1/health`. The Prisma schema has no application models yet, so database migrations and product API flows are not available.

Do not commit `.env` files, credentials, or secret keys. Keep local secrets out of source control.

## Current application behavior

The homepage includes product information and a local interactive auction preview. Preview bids and state are held in the browser and are not real room data or server-validated bids. Login and signup routes currently display placeholders.

## V1 product direction

- Private rooms for 2–10 participants with host approval to join.
- ₹120 crore virtual purse per franchise.
- Squads of 15–20 players; maximum 8 overseas players in a squad.
- Playing XI of exactly 11 purchased players; maximum 4 overseas players.
- Server-authoritative live bidding with a 15-second countdown.
- AI-assisted evaluation and leaderboard after Playing XI selection.
- No real-money betting and no auction history in V1.

Read the project status document and product requirements before changing game rules or implementation scope.

## Development notes

- The current branch is `main`.
- The repository `.gitignore` excludes the planning documents (`prd.md`, `System Architecture.md`, `API desgin.md`, and `Auction Arena 11 DB design.md`) from Git tracking. They remain available locally to the project owner.
- Update `PROJECT_STATUS.md` whenever meaningful features or project work are completed so the recorded status stays evidence-based.

