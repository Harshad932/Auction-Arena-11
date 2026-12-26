-- Add first_name and last_name columns to users table (idempotent)
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "first_name" VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "last_name" VARCHAR(50);

-- Backfill from full_name and drop full_name only if it still exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'users'
      AND column_name = 'full_name'
  ) THEN
    UPDATE "users"
    SET
      "first_name" = COALESCE("first_name", LEFT(SPLIT_PART(BTRIM("full_name"), ' ', 1), 50)),
      "last_name" = COALESCE("last_name", CASE
        WHEN POSITION(' ' IN BTRIM("full_name")) > 0
          THEN LEFT(BTRIM(SUBSTRING(BTRIM("full_name") FROM POSITION(' ' IN BTRIM("full_name")) + 1)), 50)
        ELSE NULL
      END)
    WHERE "full_name" IS NOT NULL AND BTRIM("full_name") <> '';

    ALTER TABLE "users" DROP COLUMN "full_name";
  END IF;
END $$;
