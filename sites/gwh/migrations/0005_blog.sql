-- Gear World Hub D1 (gear-world-registry): the blog of gearworldhub.com and gearworld.gr (lessons L359), 23 Dec 2026.
-- Applied by tools/gwh-blog-d1.ps1 -Apply (approval ΕΓΚΡΙΝΩ BLOG HUB ΚΑΙ GEARWORLD.GR, D1 Time Travel restore point first).
-- Additive only: one new table and its index. Rollback: DROP TABLE IF EXISTS blog_articles; (the Hub then shows an
-- empty blog, noindex, and nothing else changes).
-- Written by the chat «Blog · Άρθρα» only (INSERT and UPDATE, after «ΕΓΚΡΙΝΩ ΑΡΘΡΑ BLOG <ημερομηνία>»); read by
-- sites/gwh/blog.js, which shows only plain text and links to our own addresses (see there).
CREATE TABLE IF NOT EXISTS blog_articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang TEXT NOT NULL,                           -- en = gearworldhub.com/blog/, el = gearworld.gr/blog/ (others: translations, later)
  slug TEXT NOT NULL,                           -- a-z, 0-9 and hyphens, at most 80: the address /blog/<slug>/
  title TEXT NOT NULL,                          -- at most 120 (longer is cut)
  summary TEXT NOT NULL DEFAULT '',             -- at most 300: the list and the description for Google
  body TEXT NOT NULL DEFAULT '',                -- plain text, at most 20000: empty line = paragraph, "## " subheading, "- " bullet
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'hidden')),
  published_at TEXT NOT NULL,                   -- YYYY-MM-DD: shown from that day (London)
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  translation_of TEXT,                          -- the slug of the English article, for a translation; else NULL
  image TEXT NOT NULL DEFAULT '',               -- our own picture: /hub-cgw.jpg or https://<our domain>/....jpg|png|webp; '' = none
  image_alt TEXT NOT NULL DEFAULT '',           -- what the picture shows, at most 150
  author TEXT NOT NULL DEFAULT 'Gear World',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (lang, slug)
);
CREATE INDEX IF NOT EXISTS idx_blog_articles_list ON blog_articles (lang, status, published_at);
