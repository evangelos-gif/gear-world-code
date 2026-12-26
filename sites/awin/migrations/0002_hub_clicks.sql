-- L375 (owner, 25 Dec 2026, block of chat 1 «κλικ Hub, Group και Mega Stores σε D1»): the clicks to a store that start
-- outside the 13 sites (Mega Stores today; the Hub's clicks are the sites' own, with page_path "(hub)"). One new table
-- and its index in gear-world-awin; nothing else changes. No IP address, no name, no email.
CREATE TABLE IF NOT EXISTS hub_clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clicked_at TEXT NOT NULL,
  source TEXT NOT NULL,
  retailer TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT '',
  click_ref TEXT NOT NULL DEFAULT '',
  page_path TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS hub_clicks_time ON hub_clicks (clicked_at, source);
