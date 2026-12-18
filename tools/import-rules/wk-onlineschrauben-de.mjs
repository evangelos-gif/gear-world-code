// online-schrauben DE (Awin advertiser 28052, feed 67305, online-schrauben.de, euros) on Construction Gear World (wave K2,
// chat 3, 18 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα», at most 50,000 per very big shop; first among the German
// shops so that one German shop no longer holds over 30% of the German products, L322). Feed of 18 Dec 2026: 84,946 rows,
// all in stock, one German fastener shop with German names and folders («Schrauben > Innensechskantschrauben > ISO 4762»,
// «Muttern > Sechskantmuttern > DIN 934», «Fischer - Dübeltechnik > Schwerlast - Stahlanker»). Construction Gear World's
// Site Equipment takes them in five new groups of its own (L56): screws and bolts (with threaded rods and the shop's
// «Specials»), nuts and washers (with circlips), pins and rivets, wall plugs and anchors (Fischer), and fixing assortments.
// Under €2 stays out (a single small screw). Screws stop at 30,000, so the shop stays under 50,000 cards. Shown only in
// Germany, in German (sites/_shared/wave-k.js).
import { legacyB } from './lib/wave-b.mjs';

const SE = 'Site Equipment';
const S = legacyB({
  key: 'wk-onlineschrauben-de', advertiserId: 28052, retailer: 'online-schrauben DE', site: 'cgw', language: 'de',
  hosts: ['online-schrauben.de'], minPrice: 2, maxPrice: 3500, maxPerSubcategory: 30000,
  folder: false,
  pathPlaces: [
    [/^Sortimentskästen/i, SE, 'Fixing Assortments'],
    [/^Fischer\s*-\s*Dübel/i, SE, 'Wall Plugs & Anchors'],
    [/^(Muttern|Scheiben|Sicherungselemente)\b/i, SE, 'Nuts & Washers'],
    [/^(Stifte ohne Gewinde|Niete|Gewindestifte)\b/i, SE, 'Pins & Rivets'],
    [/^(Schrauben|HECO\s*-\s*Schrauben|Specials|Gewindestangen|BUMAX|Fix Nippel|Sonstiges)\b/i, SE, 'Screws & Bolts']
  ],
  pathOnly: 'not in a fastener folder of this shop'
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const rowInfo = S.rowInfo;
export function classify(args) {
  const c = S.classify(args);
  return c.reject ? c : { site: c.site, siteCategory: c.siteCategory, subcategory: c.subcategory, name: c.name };
}
