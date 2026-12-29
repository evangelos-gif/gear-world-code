// How many products of one shop a site keeps (the owner, 29 Dec 2026, lessons L394: «τσέκαρε τι άλλο έχει μείνει έξω από άλλους
// προμηθευτές, να μην αφήνουμε προϊόντα έξω και μισά feeds»). The limits per subcategory of the older rules files (60 to 6,000 cards,
// L164, L183) were made in November, when a category page read every row of its category (gone since L159 and L193). The live
// databases of 29 Dec 2026 showed 77 shops with full groups. From now on a rules file's own limit counts only for the shops of
// OWN_LIMIT; every other shop gives up to GROUP_MAX cards per subcategory, and no shop more than SHOP_MAX cards on one site
// (the owner, 15 Dec 2026: at most 50,000 for a very big shop). Which ones stay is fixed by the product id, as before.
export const GROUP_MAX = 20000;
export const SHOP_MAX = 50000;
// Marketplaces (they would bury the other shops, L164), bol.com (its agreement, L204), and the three very big shops whose limit
// keeps them near the 50,000 of 15 Dec 2026 over their sites together (Sneakin UK, Kids-World DE, Formadore UK, L288).
export const OWN_LIMIT = new Set(['aliexpress-uk', 'aliexpress-uk-gc', 'aliexpress-pl', 'temu-us', 'dhgate-kids-boots', 'bol-nl',
  'wk-sneakin-uk', 'wk-kidsworld-de', 'wk-formadore-uk']);

// The limit of one subcategory: `own` is the rules file's (0 or nothing: no limit).
export function groupLimit(key, own) {
  const n = Number(own) > 0 ? Number(own) : 0;
  if (!n || OWN_LIMIT.has(key)) return n;
  return Math.max(n, GROUP_MAX);
}
export function shopLimit(key) { return OWN_LIMIT.has(key) ? 0 : SHOP_MAX; }
