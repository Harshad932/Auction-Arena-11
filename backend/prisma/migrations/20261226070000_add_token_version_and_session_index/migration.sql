-- Add token_version column to users for immediate JWT invalidation on logout/password reset/change
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "token_version" INTEGER NOT NULL DEFAULT 0;

-- Ensure refresh_sessions.token_hash is unique/indexed and prune columns are indexed
CREATE INDEX IF NOT EXISTS "refresh_sessions_expires_at_idx" ON "refresh_sessions"("expires_at");
CREATE INDEX IF NOT EXISTS "refresh_sessions_revoked_at_idx" ON "refresh_sessions"("revoked_at");

-- Deduplicate any hypothetical duplicate token_hash rows before adding unique index
DELETE FROM "refresh_sessions" a
USING "refresh_sessions" b
WHERE a.id > b.id
  AND a.token_hash = b.token_hash;

CREATE UNIQUE INDEX IF NOT EXISTS "refresh_sessions_token_hash_key" ON "refresh_sessions"("token_hash");
