// The index allowlist (chat 1, 11 Dec 2026, after the Search Console drop of Men's Gear World on 29 Nov and of Technology
// Gear World on 24 Oct, each the day after an import of thousands of thin product pages): fewer, better pages in Google.
//
// With site.seoIndex === true AND a filled table seo_index in the site's D1 (product_id PRIMARY KEY, reason, added_at):
//   - a product page is "index,follow" and in the product sitemaps only when its id is in seo_index; every other product
//     page still opens for visitors (200, the same page) but says "noindex,follow" and is left out of the sitemaps;
//   - a category page (and /deals/) after page MAX_INDEXED_PAGE says "noindex,follow"; its canonical stays itself.
// The table is filled by tools/seo-index.ps1 (+ tools/seo-index.mjs): products that existed before 15 Nov 2026 with a price
// check in the last 30 days, plus products with Search Console impressions, each product indexed on ONE site of the
// network only (its "home", see tools/seo-index.mjs).
// A site where no product qualifies gets one row with id 0 (no product has it): the list is in force, no product indexed.
// Without the switch, without the table, or with an empty table, every page is exactly as before: so the code can go live
// before the table is filled, and dropping the table (or emptying it) switches the rule off without a deploy.
// Never: robots.txt, hreflang, canonical-to-self or the country views (the owner's decisions).

export const SEO_INDEX_TABLE = 'seo_index';
// The one statement of sites/<site>/migrations/*_seo_index.sql (the tests check they are the same).
export const SEO_INDEX_SQL = 'CREATE TABLE IF NOT EXISTS seo_index (product_id INTEGER PRIMARY KEY, reason TEXT NOT NULL, added_at TEXT NOT NULL);';
// Category pages 1..5 may be indexed; page 6 and after are noindex,follow while the allowlist is in force.
export const MAX_INDEXED_PAGE = 5;

export function seoIndexOn(site) {
  return Boolean(site && site.seoIndex === true);
}

// A D1 error that only says the table is not there (yet): the allowlist is not in force, the page is as before.
export function noSeoTable(err) {
  return /no such table:?\s*(main\.)?seo_index\b/i.test(String((err && err.message) || err || ''));
}

// robots of a list page (category, /deals/) with the allowlist in force: noindex,follow after MAX_INDEXED_PAGE.
export function deepListPage(page) {
  return Number(page) > MAX_INDEXED_PAGE;
}
