CREATE UNIQUE INDEX "users_username_lower_key" ON "users" (LOWER("username"));

CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (LOWER("email"));
