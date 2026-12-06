import type { Product } from './api.ts';

// «Picked from N Gear Worlds» as on the Hub's home page from Mon 7/12/2026 (owner 6/12/2026, idea A: «ΕΠΙΛΟΓΕΣ ΟΠΩΣ ΣΤΟ
// HUB»; sites/gwh/public/hub-look.js renderPicks): right under the search, 4 products at a time, the arrows show the
// next 4 and go round from the last back to the first. Nothing turns by itself (L35).
export const PICKS_PER_PAGE = 4;

export type PicksPage = { products: Product[]; page: number; pages: number };

/**
 * The products of one page. "All": one product of each Gear World in turn (the first of each, then the second...), as
 * the Hub; a Gear World's tab: its products. `page` may be any whole number: it goes round (-1 is the last page).
 */
export function picksPage(products: Product[], worlds: string[], tab: string, page: number): PicksPage {
  let shown: Product[];
  if (tab === 'all') {
    const byWorld = worlds.map(w => products.filter(p => p.worldKey === w));
    shown = [];
    for (let i = 0; byWorld.some(l => l[i]); i++) for (const l of byWorld) if (l[i]) shown.push(l[i]);
  } else shown = products.filter(p => p.worldKey === tab);
  const pages = Math.max(1, Math.ceil(shown.length / PICKS_PER_PAGE));
  const at = ((Math.trunc(page) % pages) + pages) % pages;
  return { products: shown.slice(at * PICKS_PER_PAGE, at * PICKS_PER_PAGE + PICKS_PER_PAGE), page: at, pages };
}
