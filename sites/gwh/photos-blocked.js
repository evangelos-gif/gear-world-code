// Retailers whose product photos do not load for our visitors (lessons L303, 11 Dec 2026, Manager → 4): their image
// servers answer every photo with a Cloudflare check (checked with one sample per shop in all the Greek shops of the 13
// sites, and in Chrome). ~54,000 active products. Nothing is hidden and the database does not change: their products
// only go after the products whose photos load, on every listing of the sites (categories, search, deals, /api/products),
// and the Hub and gearworld.gr leave them out of their picks, the gift finder and «Είδες στο βίντεο». A shop leaves this
// list as soon as its photos load again (Linkwise asked the shops on 11 Dec 2026). This is the Hub's copy of the sites'
// list (src/lib/photos-blocked.js); a test on each line keeps the two the same until the two lines are joined.
export const PHOTOS_BLOCKED = Object.freeze([
  'AmorAmor GR', 'Bettinastores GR', 'Bla Bla Toys GR', 'e-kellys GR', 'EasyU GR', 'Finetsato GR', 'Gounas GR',
  'Issue Fashion GR', 'Living Cruelty Free GR', 'Migato GR', 'PieDini GR', 'Pink Woman GR', 'Projectshops GR', 'Sou GR',
  'Toys.gr GR'
]);
const BLOCKED = new Set(PHOTOS_BLOCKED.map(r => r.toLowerCase()));

export function photosBlocked(retailer) {
  return BLOCKED.has(String(retailer || '').trim().toLowerCase());
}

// The same list in the same order, the products of those retailers moved after all the others (each group keeps its
// order). A product with its own retailer field (retailer, or best_retailer of a compared product) counts by it.
export function photosLast(products) {
  const list = Array.isArray(products) ? products : [];
  const ok = [];
  const later = [];
  for (const p of list) (photosBlocked(p && (p.retailer || p.best_retailer)) ? later : ok).push(p);
  return later.length ? ok.concat(later) : list;
}
