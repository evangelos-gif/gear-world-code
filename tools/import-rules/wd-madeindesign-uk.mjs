// Import rules for Made in Design UK (Daisycon programme 19887, madeindesign.co.uk) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1573. Feed of 30 Nov 2026: 9,619 rows of designer furniture, lighting and decoration in pounds, English
// names and Google folders. Its link's "dl" is another tracking link: the shop page is its "murl" (daisyconMurlField).
// Outdoor furniture (Garden Gear World), gift cards and parts stay out. The UK default: no delivery line.
// The place comes from the TYPE in the name ("Hay - Stacking chair X-Line - White - Perforated steel sheet - ..." is a
// chair, not bed linen): lib/madeindesign.mjs (lessons L254, the categories of the import of 30 Nov 2026).
import { daisyconEuShop } from './lib/wave-a.mjs';
import { daisyconMurlField } from './lib/daisycon-home.mjs';
import { midPlace } from './lib/madeindesign.mjs';

const S = daisyconEuShop({
  key: 'wd-madeindesign-uk', advertiserId: 19887, retailer: 'Made in Design UK', language: 'en', currency: 'GBP',
  shopUrl: 'https://www.madeindesign.co.uk/', minPrice: 10, maxPrice: 8000, maxPerSubcategory: 600,
});
export const RULES = S.RULES;
export const field = daisyconMurlField('https://www.madeindesign.co.uk/', 19887);
export const productKey = S.productKey;
export const displayName = S.displayName;
export function classify({ name, feedCategory = '' }) {
  const n = S.displayName(name);
  if (!n) return { reject: 'no name' };
  if (/Outdoor/i.test(feedCategory)) return { reject: 'outdoor furniture (Garden Gear World)' };
  if (/gift card|voucher|spare part|replacement/i.test(n)) return { reject: 'gift card or spare part' };
  const p = midPlace({ name: n, feedCategory, lang: 'en' });
  if (p.reject) return p;
  return { site: 'hgw', siteCategory: p.siteCategory, subcategory: p.subcategory, name: n };
}
