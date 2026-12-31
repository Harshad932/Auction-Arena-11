-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "role" "UserRole" NOT NULL DEFAULT 'USER';

-- CreateTable
CREATE TABLE IF NOT EXISTS "daily_metrics" (
  "date" VARCHAR(10) NOT NULL,
  "page_views" INTEGER NOT NULL DEFAULT 0,
  "unique_visitors" INTEGER NOT NULL DEFAULT 0,
  "new_accounts" INTEGER NOT NULL DEFAULT 0,
  "dau_count" INTEGER NOT NULL DEFAULT 0,
  "rooms_created" INTEGER NOT NULL DEFAULT 0,
  "auctions_started" INTEGER NOT NULL DEFAULT 0,
  "auctions_completed" INTEGER NOT NULL DEFAULT 0,
  "auctions_abandoned" INTEGER NOT NULL DEFAULT 0,
  "bids_placed" INTEGER NOT NULL DEFAULT 0,
  "lots_sold" INTEGER NOT NULL DEFAULT 0,
  "lots_unsold" INTEGER NOT NULL DEFAULT 0,
  "lots_skipped" INTEGER NOT NULL DEFAULT 0,
  "xis_locked" INTEGER NOT NULL DEFAULT 0,
  "xis_forfeited" INTEGER NOT NULL DEFAULT 0,
  "ai_eval_completed" INTEGER NOT NULL DEFAULT 0,
  "ai_gemini_count" INTEGER NOT NULL DEFAULT 0,
  "ai_groq_count" INTEGER NOT NULL DEFAULT 0,
  "ai_fallback_count" INTEGER NOT NULL DEFAULT 0,
  "total_auction_duration_sec" BIGINT NOT NULL DEFAULT 0,
  "auction_duration_samples" INTEGER NOT NULL DEFAULT 0,
  "room_size_2" INTEGER NOT NULL DEFAULT 0,
  "room_size_3" INTEGER NOT NULL DEFAULT 0,
  "room_size_4" INTEGER NOT NULL DEFAULT 0,
  "room_size_5" INTEGER NOT NULL DEFAULT 0,
  "room_size_6_plus" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "daily_metrics_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "daily_page_views" (
  "date" VARCHAR(10) NOT NULL,
  "path" VARCHAR(120) NOT NULL,
  "views" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "daily_page_views_pkey" PRIMARY KEY ("date", "path")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "daily_page_views_date_idx" ON "daily_page_views"("date");

-- CreateTable
CREATE TABLE IF NOT EXISTS "daily_visitors" (
  "date" VARCHAR(10) NOT NULL,
  "visitor_hash" VARCHAR(64) NOT NULL,
  CONSTRAINT "daily_visitors_pkey" PRIMARY KEY ("date", "visitor_hash")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "daily_visitors_date_idx" ON "daily_visitors"("date");

-- CreateTable
CREATE TABLE IF NOT EXISTS "daily_active_users" (
  "date" VARCHAR(10) NOT NULL,
  "user_id" UUID NOT NULL,
  CONSTRAINT "daily_active_users_pkey" PRIMARY KEY ("date", "user_id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "daily_active_users_date_idx" ON "daily_active_users"("date");

-- CreateTable
CREATE TABLE IF NOT EXISTS "ai_call_logs" (
  "id" UUID NOT NULL,
  "provider" VARCHAR(32) NOT NULL,
  "model" VARCHAR(100),
  "status" VARCHAR(16) NOT NULL,
  "latency_ms" INTEGER NOT NULL DEFAULT 0,
  "team_count" INTEGER NOT NULL DEFAULT 0,
  "error_message" VARCHAR(500),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_call_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ai_call_logs_created_at_idx" ON "ai_call_logs"("created_at");
CREATE INDEX IF NOT EXISTS "ai_call_logs_provider_status_idx" ON "ai_call_logs"("provider", "status");
