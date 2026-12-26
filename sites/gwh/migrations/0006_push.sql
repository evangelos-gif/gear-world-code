-- GWH-PUSH (lessons L373): the notifications of the Hub (web push of gearworldhub.com and gearworld.gr) and of the
-- Gear World app (Expo tokens). One new table and its index; nothing else changes. Only what a person gave by pressing
-- «Θέλω ειδοποιήσεις» / "Yes, notify me" (or the app's switch): the push address, language, country, topics, dates.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL DEFAULT '',
  auth TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en-GB',
  country TEXT NOT NULL DEFAULT '',
  topics TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT '',
  app_version TEXT NOT NULL DEFAULT '',
  time_zone TEXT NOT NULL DEFAULT '',
  site TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS push_subscriptions_kind_lang ON push_subscriptions (kind, lang, country);
