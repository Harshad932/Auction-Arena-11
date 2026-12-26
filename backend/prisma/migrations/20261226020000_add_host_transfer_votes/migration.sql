-- AlterTable: auction_sessions (30-second AFK host-transfer vote + 2-minute cooldown)
ALTER TABLE "auction_sessions"
  ADD COLUMN IF NOT EXISTS "host_vote_ends_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "host_vote_initiated_by" UUID,
  ADD COLUMN IF NOT EXISTS "host_vote_target_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "host_vote_yes_user_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "host_vote_no_user_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "host_vote_cooldown_until" TIMESTAMP(3);
