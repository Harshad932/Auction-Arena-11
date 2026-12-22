# Auction Arena XI — Project Status and AI Handoff

**Status snapshot:** 2026-12-21
**Repository:** `Auction-Arena-11`
**Branch observed:** `main` (tracking `origin/main`)
**Purpose:** Durable project overview and implementation status for the owner and future AI collaborators.

> This document records the state observed in the workspace on the date above. Update the status snapshot and sections below whenever meaningful work is completed. Treat the product requirements as intent and the source code as evidence of implementation; a requirement in a planning document is not proof that the feature exists.

## 1. Project in brief

Auction Arena XI (AA11) is a free, private multiplayer cricket auction strategy game. Friends form franchises, bid on a shared player pool using virtual money, assemble a squad and choose a Playing XI. After the auction, an AI-assisted evaluation scores eligible teams and ranks them.

The product is for entertainment and cricket strategy. It does not simulate matches, involve real-money betting, or claim official affiliation with IPL, BCCI, ICC, or a franchise.

**V1 product goal:** Launch a stable, enjoyable web experience that real cricket enthusiasts can use with friends. It should not stop at a static demo or academic prototype.

## 2. Current status at a glance

| Area | Status | Evidence / current state |
|---|---|---|
| Product definition | Defined | `prd.md` contains the V1 scope and success criteria; it is marked Final V1 Product Scope. |
| Architecture and technical planning | Drafted | Architecture, database, and API documents exist and are marked review drafts. |
| Visual direction | Started | Stitch AA11 workspace has the Auction Arena XI design system and one desktop homepage screen. |
| Marketing homepage | Built | React homepage, responsive navigation, product sections, images, motion, and an interactive local auction preview. |
| Login and signup | Placeholder | Routes exist, but each page currently renders only a heading. |
| Backend | Bootstrap only | Express app, health endpoint, configuration, error middleware, and basic Socket.IO connection logging. |
| Database | Not implemented | Prisma schema contains only generator/datasource configuration and a comment; no product models or populated migrations. |
| Authentication, rooms, auction, squads, results | Not implemented | No product API routes, feature modules, or auction event handlers are present. |
| AI evaluation | Not implemented | Defined in product/design docs only. |
| Deployment and operations | Not implemented | No Docker Compose, worker, CI/CD, deployment configuration, or monitoring setup found in the project tree. |

There is no evidence in the repository of active feature work beyond the homepage and initial application scaffolding. The latest checked history includes homepage implementation and a follow-up homepage polish/accessibility commit. The working tree was clean when this snapshot was prepared.

## 3. What exists in the repository

```text
.
├── PROJECT_STATUS.md                 # This status and handoff document
├── prd.md                            # V1 product requirements
├── System Architecture.md            # Planned system architecture (review draft)
├── Auction Arena 11 DB design.md     # Planned database design (review draft)
├── API desgin.md                     # Planned REST and Socket.IO API (review draft)
├── AA11 logo.png
├── backend/
│   ├── prisma/schema.prisma          # PostgreSQL connection only; no domain models yet
│   ├── src/app.js                    # Express middleware and /api/v1/health
│   ├── src/server.js                 # HTTP server and Socket.IO startup
│   ├── src/config/                   # env, Prisma client, Redis client factory
│   ├── src/middleware/errorHandler.js
│   ├── src/sockets/index.js           # Connect/disconnect logging only
│   └── tests/                         # Directory exists; no test files found
└── frontend/
    ├── public/images/                # Logo, stadium backgrounds, demo player portraits
    └── src/
        ├── pages/HomePage.jsx         # Current substantive application UI
        ├── pages/LoginPage.jsx        # Placeholder
        ├── pages/SignUpPage.jsx       # Placeholder
        ├── data/homepageData.js       # Static demo and marketing content
        ├── hooks/useHomepageMotion.js
        ├── index.css                  # AA11 design tokens and homepage styling
        ├── app/                       # Redux store/reducer setup
        ├── services/api/baseApi.js    # RTK Query base API only
        ├── services/socket/socketClient.js # Socket client, auto-connect disabled
        ├── routes/AppRouter.jsx
        └── features/                  # Empty feature folders for planned domains
```

The repository also contains `node_modules` locally; these are dependencies, not project implementation. The root `.gitignore` excludes the four planning documents, so they may be available in the local workspace without being tracked in Git. This status document is intended to be tracked independently.

## 4. Implemented behavior versus demo behavior

### Implemented in the current frontend

- Public landing page introducing the product and core V1 ideas.
- Header navigation, mobile menu, and navigation to `/login` and `/signup`.
- Homepage sections for the journey, features, auction preview, strategy/evaluation, and calls to action.
- Static local player/franchise data, AA11 visual tokens, stadium/player image assets, and reduced-motion handling.
- A simulated auction preview in which the visitor can change the shown lot and trigger local bid/withdraw/re-enter/reset UI state.

### Important boundary

The homepage auction preview is a front-end demonstration. It does not call the API, connect to Socket.IO, persist bids, validate purse/squad rules on a server, or represent a real room. The sample player and team data are illustrative local content, not the initial production player database.

### Backend foundation present

- Express app configured with Helmet, CORS, cookies, JSON/urlencoded parsing, and Morgan outside test mode.
- Health check at `GET /api/v1/health`.
- HTTP server startup and a Socket.IO server with CORS and basic connection/disconnection logs.
- Environment variable loading and basic Prisma/Redis client setup.
- Redux Toolkit/RTK Query and Socket.IO client dependencies/configuration on the frontend.

These are scaffolding pieces; product workflows and security behavior described in the documents are not yet implemented.

## 5. V1 product rules to preserve

- Private rooms only; 2–10 participants. Host approves joining requests.
- Each room participant controls one franchise and chooses a unique team colour.
- Each franchise starts with **₹120 crore**.
- Squad size: **15–20 players**. Maximum **8 overseas players** in a squad.
- Playing XI: exactly **11** purchased players and at most **4 overseas players**; choose distinct captain and vice-captain from the XI.
- Auction pool is planned at roughly **400 players** (about 250 Indian and 150 overseas), presented in categories: Marquee, Batters, All-rounders, Wicketkeepers, Fast bowlers, Spinners.
- Countdown: **15 seconds**, reset on an accepted bid. The server must be authoritative for bidding, timers, purse, limits, and player sale.
- Category “Done” expresses a team’s current preference; it does not prevent that team from bidding. Host may skip remaining category players only after all eligible teams mark Done.
- Disconnection does not erase an accepted bid or stop the auction. Host transfer and recovery are part of the intended experience.
- AI evaluation ranks qualified teams after Playing XI submission. The proposed score is out of 100 with shared criteria; deterministic scoring plus generated explanation is the planned approach.
- Auction history is excluded from V1. Room-specific auction data is cleaned up after results are presented; user accounts and the global player pool remain.
- No email verification, social login, real-money betting, cash prizes, or paid usage in V1. Password reset by email is in scope.

See `prd.md` for complete rules and exclusions. If implementation details conflict with the PRD, surface the discrepancy and resolve it deliberately rather than silently changing product behavior.

## 6. Intended architecture

The approved direction in the planning docs is a **modular monolith**:

- React + JavaScript, React Router, Redux Toolkit, RTK Query, Tailwind CSS.
- Node.js + Express backend, REST APIs for normal operations, Socket.IO for live auction events.
- PostgreSQL + Prisma as the authoritative persistent data store.
- Redis for Socket.IO cross-instance coordination, short-lived coordination/cache, and BullMQ jobs; Redis is not the source of truth for accepted bids.
- JWT access tokens plus rotating refresh tokens; authenticated and room-authorized socket connections.
- BullMQ worker jobs for longer tasks such as AI evaluation, email, cleanup, and recovery.
- External AI provider (OpenAI or Gemini not yet selected); historical player evaluation data is separate from the main application player table.

Do not add microservices unless real scale or operational needs justify them. The detailed plans are proposals, not implemented contracts; check for unresolved decisions in the API and database documents.

## 7. Recommended implementation sequence

This is a practical sequence derived from the PRD and the current baseline, not a claim that these items are already underway:

1. Establish project operating basics: README/setup, environment validation, health/dependency checks, and a clear dev workflow.
2. Implement and migrate core Prisma models and constraints for users, sessions, rooms, join requests, participants, franchises, and players.
3. Implement authentication and profile flows, then connect the login/signup pages.
4. Implement private rooms, host approvals, membership, franchise setup, colour reservation, deadlines, and readiness.
5. Seed/manage the player pool and implement auction lifecycle, server timers, atomic bids, purchases, purse/squad/overseas validation, pause/resume, and category Done/skip.
6. Implement socket authentication, room authorization, reconnect/state recovery, and host transfer.
7. Implement squad and Playing XI finalisation, evaluation orchestration, leaderboard/results, and safe cleanup.
8. Add operational/security hardening, concurrency/recovery coverage, responsive end-to-end verification, deployment, monitoring, and backups.

## 8. Known planning decisions and questions

The PRD is the V1 product baseline. The technical documents retain open decisions that should be resolved before dependent implementation, including:

- Bid submission over Socket.IO only or REST fallback; exact visibility of accepted bid history.
- Explicit auction-state recovery endpoint and reconnection contract.
- Persistence and retention for notifications, operational logs, and short-lived results.
- Playing XI draft edit/lock behavior and when evaluation starts.
- Player photo upload mechanism and player evaluation dataset location.
- Franchise abbreviation generation/edit rules and final team colour palette.
- Exact database retention/cleanup mechanics and required operational audit records.
- AI provider choice, historical data source, deterministic scoring detail, and retry policy.
- Deployment provider, production topology, and monitoring/backup choices.

Keep scope aligned with the PRD while resolving these technical details. Record material decisions in the relevant design document and update this status file when they affect implementation.

## 9. Design status

The Stitch workspace project is **AA11** (private). It currently contains:

- A design system named **Auction Arena XI - Design System**.
- One desktop screen named **Auction Arena XI — Homepage** (1280 px wide in Stitch).

The visual direction is a premium, dark stadium-night interface using midnight/navy surfaces, electric blue for primary interaction, championship gold for prestige/highlights, and Alatsi / Instrument Sans / Red Hat Mono typography. The homepage implementation already uses this direction. Core authenticated, room, auction, squad, and results screens have not yet been confirmed in Stitch or implemented in the app.

## 10. Git and document handling

- Last inspected branch: `main`, tracking `origin/main`.
- Last inspected working tree before adding this document: clean.
- Recent visible history included initial backend setup, homepage implementation, and homepage refinement/accessibility work.
- `.gitignore` contains explicit entries for `prd.md`, `System Architecture.md`, `API desgin.md`, and `Auction Arena 11 DB design.md`. Keep this status file free of credentials and personal secrets. If the owner wants the source planning docs versioned too, update ignore policy as a separate, intentional change.

## 11. How a future AI should work on AA11

1. Read this file first for orientation, then read the relevant section of `prd.md` and the applicable technical design document.
2. Inspect the current source before assuming a feature exists. Do not describe planned functionality as implemented.
3. Preserve V1 constraints, especially the server-authoritative auction rules, private-room model, purse/squad limits, no-real-money positioning, and cleanup behavior.
4. Follow the existing React + JavaScript and Express + Prisma + PostgreSQL direction unless a specific reason and owner decision support a change.
5. Do not use the homepage mock data as production data or treat its simulated bidding as an auction implementation.
6. For each substantial task, update the status snapshot, current progress table, and relevant repository evidence after the work is actually complete. Note verification performed and remaining gaps.
7. Ask the owner only when a decision materially changes product scope or cannot be reasonably inferred from the PRD/designs. Make routine implementation choices and keep moving.

## 12. Status update template

When updating this document, refresh the date and use concise evidence-based entries:

```text
Completed since last snapshot:
- [feature] — [implementation evidence / route / module]

Currently in progress:
- [feature] — [what is implemented and what remains]

Next:
- [highest-priority next slice]

Verification:
- [checks run and result, or “not run”]

Open decisions / blockers:
- [decision or dependency, if any]
```

Do not mark a feature complete solely because a screen, placeholder, interface, or design exists; use end-to-end behavior and its actual integration as the completion evidence.
