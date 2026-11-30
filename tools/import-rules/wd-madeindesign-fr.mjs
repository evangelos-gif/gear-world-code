// Import rules for Made in Design FR (Daisycon programme 19884, madeindesign.com) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1573. Feed of 30 Nov 2026: 4,351 rows with French names and folders (the French and Belgian programme; Belgium would be the 11th view group of HGW, L199): designer furniture, lighting and decoration.
// Its link's "dl" is another tracking link: the shop page is its "murl" (daisyconMurlField). Outdoor furniture (Garden
// Gear World) and parts stay out. France only, in French (sites/_shared/wave-d.js).
// The place comes from the TYPE in the name, not from the model, material or designer ("Lampes Gras" is a lamp, not
// artificial grass): lib/madeindesign.mjs (lessons L254, the categories of the import of 30 Nov 2026).
import { daisyconEuShop } from './lib/wave-a.mjs';
import { daisyconMurlField } from './lib/daisycon-home.mjs';
import { midPlace } from './lib/madeindesign.mjs';

const S = daisyconEuShop({
  key: 'wd-madeindesign-fr', advertiserId: 19884, retailer: 'Made in Design FR', language: 'fr',
  shopUrl: 'https://www.madeindesign.com/', minPrice: 10, maxPrice: 8000, maxPerSubcategory: 600,
  notPath: /Outdoor|Extérieur|Exterieur|d'extérieur|Außen|Aussen|Gartenmöbel/i, notPathWhy: 'outdoor furniture (Garden Gear World)',
});
export const RULES = S.RULES;
export const field = daisyconMurlField('https://www.madeindesign.com/', 19884);
export const productKey = S.productKey;
export const displayName = S.displayName;
const NOT_PATH = /Outdoor|Extérieur|Exterieur|d'extérieur|Außen|Aussen|Gartenmöbel/i;
export function classify({ name, feedCategory = '' }) {
  const n = S.displayName(name);
  if (!n) return { reject: 'no name' };
  if (NOT_PATH.test(feedCategory)) return { reject: 'outdoor furniture (Garden Gear World)' };
  if (/gutschein|geschenkkarte|carte cadeau|gift card/i.test(n)) return { reject: 'gift card' };
  const p = midPlace({ name: n, feedCategory, lang: 'fr' });
  if (p.reject) return p;
  return { site: 'hgw', siteCategory: p.siteCategory, subcategory: p.subcategory, name: n };
}
