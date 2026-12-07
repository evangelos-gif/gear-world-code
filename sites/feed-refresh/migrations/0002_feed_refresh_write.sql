-- gear-world-awin, PHASE 2 of the nightly feed refresh («Γ», the owner's decision of 7 Dec 2026, lessons L283): the
-- Worker gear-world-feed-refresh may WRITE price, stock and the "price checked" date to the 13 site databases (never a
-- picture). Two additions next to the phase 1 tables, nothing else changes:
--  1. feed_refresh_hidden: every row the Worker hides, recorded BEFORE it is hidden, so the setup tool can show (and the
--     owner undo) exactly what the refresh hid. One row per product (the newest hide); kept 90 days. shown_at: when the
--     setup tool's unhide step showed it again (the Worker never hides such a row again while the record is kept).
--  2. feed_refresh_plan.applied: 1 when the row's numbers are what was actually WRITTEN to the site (write mode), 0 (the
--     default, every row of phase 1) when they are what a rehearsal says WOULD change.
-- Applied once, by the setup tool, through this Worker's own migrations list (d1_migrations_feed_refresh: wrangler runs
-- each file once). The CREATE is IF NOT EXISTS; SQLite has no ADD COLUMN IF NOT EXISTS, so on a database that has the
-- column already (only by hand) this file stops at the ALTER with "duplicate column name: applied" and changes nothing
-- else (the way of sites/*/migrations/*_product_images.sql). Undo: DROP TABLE IF EXISTS feed_refresh_hidden; and
-- ALTER TABLE feed_refresh_plan DROP COLUMN applied; (after the Worker is back in rehearsal: the rehearsal never reads
-- either of them).
CREATE TABLE IF NOT EXISTS feed_refresh_hidden (
  site TEXT NOT NULL,                    -- cgw, mgw, ... (FEED_SITES)
  product_id INTEGER NOT NULL,           -- products.id on that site
  cycle_at TEXT NOT NULL,                -- the cycle that hid it
  feed_id INTEGER NOT NULL,              -- the Awin feed that no longer has it
  retailer TEXT,                         -- the shop name of the row on the site
  hidden_at TEXT NOT NULL,
  old_date TEXT,                         -- the site's "price checked" date before (updated_at / last_seen_at)
  shown_at TEXT,                         -- NULL; the time the unhide step showed it again (feed-refresh-setup -Step unhide)
  PRIMARY KEY (site, product_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_feed_refresh_hidden_cycle ON feed_refresh_hidden (cycle_at, site);
-- The rows shown again, read by the Worker at every run in write mode: only they are in this partial index.
CREATE INDEX IF NOT EXISTS idx_feed_refresh_hidden_shown ON feed_refresh_hidden (site, product_id) WHERE shown_at IS NOT NULL;

ALTER TABLE feed_refresh_plan ADD COLUMN applied INTEGER NOT NULL DEFAULT 0;
