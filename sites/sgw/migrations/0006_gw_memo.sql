-- L315 (the owner's approval of P1, 14 Dec 2026): the counts, filters and census of the site, kept once
-- for every data centre (src/lib/memo.js). Only numbers of the site's own products; never a visitor, a key or a click.
-- Made by tools/memo-table.ps1 (a Time Travel restore point first); without it the site works as before.
CREATE TABLE IF NOT EXISTS gw_memo (key TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL, lease INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
