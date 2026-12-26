-- Replace users.full_name with users.first_name and users.last_name
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "first_name" VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "last_name" VARCHAR(50);

UPDATE "users"
SET
  "first_name" = NULLIF(SPLIT_PART(BTRIM("full_name"), ' ', 1), ''),
  "last_name" = NULLIF(BTRIM(SUBSTRING(BTRIM("full_name") FROM LENGTH(SPLIT_PART(BTRIM("full_name"), ' ', 1)) + 1)), '')
WHERE "full_name" IS NOT NULL;

ALTER TABLE "users"
  DROP COLUMN IF EXISTS "full_name";
