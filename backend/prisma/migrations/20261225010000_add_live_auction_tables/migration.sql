-- CreateEnum
CREATE TYPE "AuctionPhase" AS ENUM ('INTRO', 'BIDDING', 'HAMMER', 'REVEAL', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AuctionLotStatus" AS ENUM ('PENDING', 'ACTIVE', 'SOLD', 'UNSOLD', 'SKIPPED');

-- CreateTable
CREATE TABLE "auction_sessions" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "current_category" "PlayerCategory" NOT NULL,
    "category_index" SMALLINT NOT NULL DEFAULT 0,
    "phase" "AuctionPhase" NOT NULL DEFAULT 'INTRO',
    "current_lot_id" UUID,
    "current_bid_amount" BIGINT,
    "highest_bidder_franchise_id" UUID,
    "highest_bidder_user_id" UUID,
    "bid_count" INTEGER NOT NULL DEFAULT 0,
    "is_paused" BOOLEAN NOT NULL DEFAULT false,
    "paused_remaining_ms" INTEGER,
    "phase_ends_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auction_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction_lots" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "category" "PlayerCategory" NOT NULL,
    "category_order" SMALLINT NOT NULL,
    "pick_order" INTEGER NOT NULL,
    "lot_number" INTEGER NOT NULL,
    "status" "AuctionLotStatus" NOT NULL DEFAULT 'PENDING',
    "base_price" BIGINT NOT NULL,
    "winning_franchise_id" UUID,
    "winning_price" BIGINT,
    "started_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auction_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction_bids" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "franchise_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auction_bids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lot_withdrawals" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "franchise_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lot_withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category_skip_votes" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "category" "PlayerCategory" NOT NULL,
    "franchise_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_skip_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "squad_players" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "franchise_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "purchase_price" BIGINT NOT NULL,
    "is_overseas" BOOLEAN NOT NULL,
    "acquired_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "squad_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction_events" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "team_abbr" VARCHAR(8),
    "team_color" VARCHAR(20),
    "message" VARCHAR(240) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auction_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auction_sessions_room_id_key" ON "auction_sessions"("room_id");

-- CreateIndex
CREATE UNIQUE INDEX "auction_sessions_current_lot_id_key" ON "auction_sessions"("current_lot_id");

-- CreateIndex
CREATE INDEX "auction_sessions_phase_is_paused_idx" ON "auction_sessions"("phase", "is_paused");

-- CreateIndex
CREATE UNIQUE INDEX "auction_lots_session_id_player_id_key" ON "auction_lots"("session_id", "player_id");

-- CreateIndex
CREATE INDEX "auction_lots_session_id_category_status_idx" ON "auction_lots"("session_id", "category", "status");

-- CreateIndex
CREATE INDEX "auction_lots_room_id_status_idx" ON "auction_lots"("room_id", "status");

-- CreateIndex
CREATE INDEX "auction_bids_lot_id_created_at_idx" ON "auction_bids"("lot_id", "created_at");

-- CreateIndex
CREATE INDEX "auction_bids_session_id_idx" ON "auction_bids"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "lot_withdrawals_lot_id_franchise_id_key" ON "lot_withdrawals"("lot_id", "franchise_id");

-- CreateIndex
CREATE UNIQUE INDEX "category_skip_votes_session_id_category_franchise_id_key" ON "category_skip_votes"("session_id", "category", "franchise_id");

-- CreateIndex
CREATE UNIQUE INDEX "squad_players_lot_id_key" ON "squad_players"("lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "squad_players_room_id_player_id_key" ON "squad_players"("room_id", "player_id");

-- CreateIndex
CREATE INDEX "squad_players_franchise_id_idx" ON "squad_players"("franchise_id");

-- CreateIndex
CREATE INDEX "auction_events_session_id_created_at_idx" ON "auction_events"("session_id", "created_at");

-- AddForeignKey
ALTER TABLE "auction_sessions" ADD CONSTRAINT "auction_sessions_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_lots" ADD CONSTRAINT "auction_lots_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auction_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_lots" ADD CONSTRAINT "auction_lots_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_lots" ADD CONSTRAINT "auction_lots_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_lots" ADD CONSTRAINT "auction_lots_winning_franchise_id_fkey" FOREIGN KEY ("winning_franchise_id") REFERENCES "franchises"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_bids" ADD CONSTRAINT "auction_bids_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auction_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_bids" ADD CONSTRAINT "auction_bids_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "auction_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_bids" ADD CONSTRAINT "auction_bids_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "franchises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_bids" ADD CONSTRAINT "auction_bids_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot_withdrawals" ADD CONSTRAINT "lot_withdrawals_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "auction_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot_withdrawals" ADD CONSTRAINT "lot_withdrawals_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "franchises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot_withdrawals" ADD CONSTRAINT "lot_withdrawals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_skip_votes" ADD CONSTRAINT "category_skip_votes_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auction_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_skip_votes" ADD CONSTRAINT "category_skip_votes_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "franchises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_skip_votes" ADD CONSTRAINT "category_skip_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "squad_players" ADD CONSTRAINT "squad_players_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "squad_players" ADD CONSTRAINT "squad_players_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "franchises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "squad_players" ADD CONSTRAINT "squad_players_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "squad_players" ADD CONSTRAINT "squad_players_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "auction_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction_events" ADD CONSTRAINT "auction_events_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auction_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
