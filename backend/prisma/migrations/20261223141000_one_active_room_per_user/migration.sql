-- Enforce at most one active room membership per user at the database level
CREATE UNIQUE INDEX IF NOT EXISTS "room_participants_one_active_per_user_idx"
ON "room_participants" ("user_id")
WHERE "status" IN ('ACTIVE', 'DISCONNECTED');
