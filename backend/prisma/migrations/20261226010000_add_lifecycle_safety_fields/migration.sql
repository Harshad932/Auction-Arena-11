-- AlterTable: rooms (5-minute Playing XI deadline)
ALTER TABLE "rooms"
  ADD COLUMN IF NOT EXISTS "xi_deadline_at" TIMESTAMP(3);

-- AlterTable: room_participants (AFK forfeit & auto-saved Playing XI draft)
ALTER TABLE "room_participants"
  ADD COLUMN IF NOT EXISTS "xi_forfeited" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "xi_draft" JSONB;

-- AlterTable: auction_sessions (30-second majority close-room vote state)
ALTER TABLE "auction_sessions"
  ADD COLUMN IF NOT EXISTS "close_vote_ends_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "close_vote_initiated_by" UUID,
  ADD COLUMN IF NOT EXISTS "close_vote_yes_user_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "close_vote_no_user_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
