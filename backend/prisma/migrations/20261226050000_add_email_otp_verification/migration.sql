-- CreateEnum: OtpPurpose
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OtpPurpose') THEN
    CREATE TYPE "OtpPurpose" AS ENUM ('REGISTER_VERIFY', 'PASSWORD_RESET');
  END IF;
END $$;

-- AlterTable: users (mark existing accounts verified so legacy users are unaffected)
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "email_verified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "email_verified_at" TIMESTAMP(3);

UPDATE "users"
SET "email_verified" = true,
    "email_verified_at" = COALESCE("email_verified_at", "created_at")
WHERE "email_verified" = false;

-- CreateTable: email_otps
CREATE TABLE IF NOT EXISTS "email_otps" (
  "id" UUID NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "purpose" "OtpPurpose" NOT NULL,
  "code_hash" VARCHAR(255) NOT NULL,
  "payload" JSONB,
  "attempts" SMALLINT NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "resend_available_at" TIMESTAMP(3) NOT NULL,
  "consumed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "email_otps_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "email_otps_email_purpose_consumed_at_idx"
  ON "email_otps"("email", "purpose", "consumed_at");
