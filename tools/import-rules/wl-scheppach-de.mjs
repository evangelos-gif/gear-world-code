// scheppach (Awin advertiser 18306, feed 36123, scheppach.com, euros) on Construction and Garden Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Feed of 29 Dec 2026: 1,220 rows of the German machine maker's own shop, German names, German folders («Produkte > Heimwerker >
// Sägen > Tischkreissägen»). Workshop machines and compressors -> CGW Power Tools; site machines, generators, trolleys, hoists
// and tool cases -> CGW Site Equipment; mowers, saws for firewood, shredders, pumps -> GGW. «B-Ware» (used or returned
// goods) and accessories (blades, sandpaper, hoses, oil) stay out. Germany only, in German (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-scheppach-de', advertiserId: 18306, retailer: 'scheppach DE', currency: 'EUR',
  shop: shopOf('scheppach.com'), sites: ['cgw', 'ggw'], minPrice: 20, maxPrice: 9000, maxPerSubcategory: 1000 });

export const displayName = name => noSale(clean(name)).trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const p = String(feedCategory || '');
  if (!n) return { reject: 'no name' };
  if (/B-Ware|refurbished|gebraucht|generalüberholt/i.test(`${n} ${p}`)) return { reject: 'B-Ware (returned or used goods)' };
  if (/Zubehör|Untergestelle|Schmierstoffe/i.test(p)) return { reject: 'accessory or consumable' };
  const c = (site, siteCategory, subcategory) => ({ site, siteCategory, subcategory, name: n });
  if (/Gartenmöbel/i.test(p)) return { reject: 'garden furniture (4 rows, no clear kind)' };
  if (/Pumpen/i.test(p)) return c('ggw', 'Watering & Irrigation', 'Irrigation Systems');
  if (/Akku-Gartengeräte|Brennholztechnik|Garten & Hof/i.test(p)) return c('ggw', 'Power Garden Tools', 'Outdoor Power Tools');
  if (/Baumaschinen > (Bohrhämmer|Elektro-Abbruchhammer|Wand-|Fliesenschneid)|Akku-Werkstattgeräte|Akku Serie$/i.test(p)) return c('cgw', 'Power Tools', 'Power Tools');
  if (/Baumaschinen|Werkstatteinrichtungen|Heizlüfter/i.test(p)) return c('cgw', 'Site Equipment', 'Site Equipment');
  if (/Heimwerker/i.test(p)) return c('cgw', 'Power Tools', 'Power Tools');
  return { reject: 'not in a machine folder of this shop' };
}
