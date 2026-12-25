-- AlterEnum
ALTER TYPE "RoomStatus" ADD VALUE IF NOT EXISTS 'EVALUATING';

-- AlterTable
ALTER TABLE "room_participants" ADD COLUMN "left_post_auction_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "playing_xis" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "franchise_id" UUID NOT NULL,
    "captain_player_id" UUID NOT NULL,
    "vice_captain_player_id" UUID NOT NULL,
    "wicketkeeper_player_id" UUID NOT NULL,
    "is_locked" BOOLEAN NOT NULL DEFAULT true,
    "locked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playing_xis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "playing_xi_slots" (
    "id" UUID NOT NULL,
    "playing_xi_id" UUID NOT NULL,
    "slot_number" SMALLINT NOT NULL,
    "squad_player_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "is_captain" BOOLEAN NOT NULL DEFAULT false,
    "is_vice_captain" BOOLEAN NOT NULL DEFAULT false,
    "is_wicketkeeper" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "playing_xi_slots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "playing_xis_franchise_id_key" ON "playing_xis"("franchise_id");

-- CreateIndex
CREATE INDEX "playing_xis_room_id_idx" ON "playing_xis"("room_id");

-- CreateIndex
CREATE UNIQUE INDEX "playing_xi_slots_squad_player_id_key" ON "playing_xi_slots"("squad_player_id");

-- CreateIndex
CREATE UNIQUE INDEX "playing_xi_slots_playing_xi_id_slot_number_key" ON "playing_xi_slots"("playing_xi_id", "slot_number");

-- AddForeignKey
ALTER TABLE "playing_xis" ADD CONSTRAINT "playing_xis_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playing_xis" ADD CONSTRAINT "playing_xis_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "franchises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playing_xi_slots" ADD CONSTRAINT "playing_xi_slots_playing_xi_id_fkey" FOREIGN KEY ("playing_xi_id") REFERENCES "playing_xis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playing_xi_slots" ADD CONSTRAINT "playing_xi_slots_squad_player_id_fkey" FOREIGN KEY ("squad_player_id") REFERENCES "squad_players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
