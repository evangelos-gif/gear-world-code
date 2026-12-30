// The wig shops of Awin US (Nadula 30009, Sunber 30171, Klaiyi 30175) on Women's Gear World, under Beauty & Fragrances > «Wigs &
// Hair Extensions», as WOWANGEL US (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Dollars, the US only (sites/_shared/wave-l.js). Sale words at the start of a name, mystery boxes, lashes and tools stay off the cards.
import { rulesOf, noSale, SERVICE } from './wave-a.mjs';

export function wigShop({ key, advertiserId, retailer, brand, host, feed }) {
  const RULES = rulesOf({ key, advertiserId, retailer, currency: 'USD', shop: new RegExp(`^https?://(?:www\\.|m\\.)?${host.replace('.', '\\.')}/`, 'i'), sites: ['wgw'], minPrice: 20, maxPrice: 1200, joinSameName: true });
  const displayName = name => noSale(String(name || '').replace(/【[^】]*】/g, ' ').replace(/^\s*[^|]{0,40}(?:off|sale|deals?|clearance|flash|new|only)[^|]{0,30}\|\s*/i, '').replace(/\b(?:flash|clearance|black friday|christmas|new year) sale\b|\bVIP only\b/gi, ' ').replace(/\s{2,}/g, ' ')).replace(/\s*\|\s*$/, '').trim();
  const classify = ({ name }) => {
    const n = displayName(name);
    if (!n) return { reject: 'no name' };
    if (SERVICE.test(n) || /mystery|lucky (?:box|bag)|win win|special offer|test link|\$\s?\d+/i.test(name)) return { reject: 'gift card, mystery box or an offer, not one product' };
    if (/eyelash|lashes|\b(?:glue|tape|brush|comb|stand|mannequin|spray|shampoo|wig cap)\b/i.test(n) && !/lace|bundles?|hair weave/i.test(n)) return { reject: 'lashes or wig accessory' };
    if (!/wigs?|bundles?|weaves?|closures?|frontals?|braiding hair|extensions?|ponytail|bangs|topper/i.test(n)) return { reject: 'not a wig or hair extension' };
    return { site: 'wgw', siteCategory: 'Beauty & Fragrances', subcategory: 'Wigs & Hair Extensions', name: n };
  };
  return { RULES, displayName, classify, feedFiles: archive => [`${archive}/AWIN_${advertiserId}_${feed}.csv.gz`], displayBrand: () => brand };
}
