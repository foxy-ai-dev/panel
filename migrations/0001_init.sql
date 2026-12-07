CREATE TABLE IF NOT EXISTS telegram_send_limits (
  chat_id TEXT PRIMARY KEY NOT NULL,
  last_sent_ms INTEGER NOT NULL DEFAULT 0,
  blocked_until_ms INTEGER NOT NULL DEFAULT 0
);
