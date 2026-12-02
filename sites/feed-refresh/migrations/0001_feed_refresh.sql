-- gear-world-awin, the tables of the nightly feed refresh («Γ», 2 Dec 2026, lessons L266), used by the private Worker
-- gear-world-feed-refresh (src/feed-refresh.js). NEW tables only, next to the sales and bol.com refresh tables, so the
-- Manager and the 07:40 report read them in one place. Own migrations list (d1_migrations_feed_refresh). Every
-- statement is IF NOT EXISTS / DO NOTHING. PHASE 1 = REHEARSAL: these tables are the ONLY thing the Worker writes.

-- One row per run (every hour at :37). ok: 1 good, 0 problem, 2 held (switch off or nothing to do; never a problem).
-- Never a key in message. Only the newest 1,000 are kept.
CREATE TABLE IF NOT EXISTS feed_refresh_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ran_at TEXT NOT NULL,
  ok INTEGER NOT NULL,
  state TEXT NOT NULL,                   -- ok, error, held
  mode TEXT NOT NULL,                    -- rehearsal (the only mode of phase 1)
  feeds_done INTEGER NOT NULL DEFAULT 0, -- feeds read in this run
  feeds_left INTEGER NOT NULL DEFAULT 0, -- feeds still to read in this cycle
  seconds INTEGER NOT NULL DEFAULT 0,
  cycle_at TEXT,
  message TEXT
);
CREATE INDEX IF NOT EXISTS idx_feed_refresh_runs_ran ON feed_refresh_runs (ran_at);

-- Small facts: enabled ('1'/'0', the switch, read at the start of every run; the setup tool's disable step sets '0'),
-- commit (the code version, for the live-version guard L156), cycle (JSON: when it started, the feeds to read, where
-- it stands, the shop names of each site).
CREATE TABLE IF NOT EXISTS feed_refresh_meta (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT NOT NULL
);
INSERT INTO feed_refresh_meta (key, value, updated_at) VALUES ('enabled', '1', datetime('now')) ON CONFLICT (key) DO NOTHING;

-- Each Awin feed the Worker read: its products last time (L168: a feed far smaller than last time is held), when, how
-- long, and how it went. WITHOUT ROWID: one write per feed.
CREATE TABLE IF NOT EXISTS feed_refresh_feeds (
  network TEXT NOT NULL,                 -- awin (phase 1)
  feed_id INTEGER NOT NULL,
  advertiser_id INTEGER,
  merchant TEXT,
  rows_last INTEGER NOT NULL DEFAULT 0,
  read_at TEXT,
  seconds INTEGER NOT NULL DEFAULT 0,
  state TEXT,                            -- ok, held (L168), stale (L39), no-sites, error
  message TEXT,
  PRIMARY KEY (network, feed_id)
) WITHOUT ROWID;

-- What a refresh WOULD change, per cycle, site and feed: the rehearsal report. Only the newest 7 cycles are kept.
CREATE TABLE IF NOT EXISTS feed_refresh_plan (
  cycle_at TEXT NOT NULL,
  site TEXT NOT NULL,
  network TEXT NOT NULL,
  feed_id INTEGER NOT NULL,
  merchant TEXT,
  active INTEGER NOT NULL DEFAULT 0,     -- active products of this shop on the site
  matched INTEGER NOT NULL DEFAULT 0,    -- of them, found in the feed
  price INTEGER NOT NULL DEFAULT 0,      -- price would change
  image INTEGER NOT NULL DEFAULT 0,      -- picture would change
  to_out INTEGER NOT NULL DEFAULT 0,     -- would become sold out
  to_in INTEGER NOT NULL DEFAULT 0,      -- would be in stock again
  hides INTEGER NOT NULL DEFAULT 0,      -- would be hidden (no longer in the feed)
  big_price INTEGER NOT NULL DEFAULT 0,  -- price jump over 3 times: listed, not changed
  date_bumps INTEGER NOT NULL DEFAULT 0, -- confirmed by the feed, site date older than 7 days: date would be written
  writes INTEGER NOT NULL DEFAULT 0,     -- estimated D1 row writes of all that
  stale INTEGER NOT NULL DEFAULT 0,      -- 1: the feed's products are older than 30 days, nothing would change
  safe INTEGER NOT NULL DEFAULT 1,       -- 0: the feed misses more than half: nothing would be hidden
  PRIMARY KEY (cycle_at, site, network, feed_id)
) WITHOUT ROWID;
