-- CreateEnum
CREATE TYPE "PlayerRole" AS ENUM ('BATTER', 'WICKETKEEPER', 'ALL_ROUNDER', 'FAST_BOWLER', 'SPINNER');

-- CreateEnum
CREATE TYPE "PlayerCategory" AS ENUM ('MARQUEE', 'BATTERS', 'ALL_ROUNDERS', 'WICKETKEEPERS', 'FAST_BOWLERS', 'SPINNERS');

-- CreateTable
CREATE TABLE "players" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "nationality" VARCHAR(80) NOT NULL,
    "date_of_birth" DATE NOT NULL,
    "primary_role" "PlayerRole" NOT NULL,
    "secondary_role" "PlayerRole",
    "batting_style" VARCHAR(50),
    "bowling_style" VARCHAR(100),
    "category" "PlayerCategory" NOT NULL,
    "base_price" BIGINT NOT NULL,
    "emerging" BOOLEAN NOT NULL DEFAULT false,
    "uncapped" BOOLEAN NOT NULL DEFAULT false,
    "photograph_key" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "players_category_idx" ON "players"("category");

-- CreateIndex
CREATE INDEX "players_primary_role_category_idx" ON "players"("primary_role", "category");

-- CreateIndex
CREATE INDEX "players_is_active_idx" ON "players"("is_active");
