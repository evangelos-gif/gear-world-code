// BrillenPlatz (Awin advertiser 13850, feed 32473, brillenplatz.de, euros) on Women's Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Waited since 1 Dec 2026 (wave E: «Women's Gear World waits»). Feed of 29 Dec 2026: 6,266 rows, all in stock: frames
// («Brillen»), sunglasses, ready readers; names are brand, model, size and colour, so the feed does not say men or women. Only the frames and
// sunglasses whose colour or name is plainly a women's one would be a guess, so all sunglasses and frames go to WGW's
// unisex groups «Sunglasses» and «Eyeglasses»; sport, ski and children's glasses, readers and accessories stay out. The second
// feed (80603) has the same products. Germany only (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-brillenplatz-de', advertiserId: 13850, retailer: 'BrillenPlatz DE', currency: 'EUR',
  shop: shopOf('brillenplatz.de'), sites: ['wgw'], minPrice: 10, maxPrice: 1500, maxPerSubcategory: 3000 });
export function feedFiles(archive) { return [`${archive}/AWIN_13850_32473.csv.gz`]; }
export const displayName = name => noSale(clean(name)).trim();
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  const c = (subcategory, word) => ({ site: 'wgw', siteCategory: 'Bags & Accessories', subcategory, name: /brille/i.test(n) ? n : `${n} ${word}` });
  if (/\bCLIP\b|Zubehör|Kinder|Junior/i.test(`${n} ${feedCategory}`)) return { reject: 'clip, accessory or children\'s glasses' };
  if (/^(Sonnenbrillen|Gleitsicht Sonnenbrillen)$/i.test(feedCategory)) return c('Sunglasses', 'Sonnenbrille');
  if (/^Brillen$/i.test(feedCategory)) return c('Eyeglasses', 'Brille');
  return { reject: 'sport, ski or reading glasses, or a magnifier' };
}
