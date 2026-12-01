// Import rules for The Towel Shop (Awin 5611, thetowelshop.co.uk, pounds) on Home Gear World.
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 1 Dec 2026: 1,327 rows of towels, bath sheets, bed linen, duvets, pillows and protectors (one Awin folder, "Home
// Textiles"); placed by the name. Tablecloths and catering linen stay out (no place on HGW). The UK default.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-towelshop-uk', advertiserId: 5611, retailer: 'The Towel Shop UK', currency: 'GBP',
  shop: shopOf('thetowelshop.co.uk'), sites: ['hgw'], minPrice: 3, maxPrice: 600, maxPerSubcategory: 600 });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

export function classify({ name }) {
  const n = displayName(name);
  const sub = s => ({ site: 'hgw', siteCategory: 'Bedding & Bath', subcategory: s, name: n });
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (/\b(table ?cloths?|napkins?|tea towels?|aprons?|table runners?)\b/i.test(n)) return { reject: 'table linen: no place on HGW' };
  if (/\bmattress protectors?\b|\bprotectors?\b/i.test(n)) return sub('Mattress Protector');
  if (/\btoppers?\b/i.test(n)) return sub('Mattress Topper');
  if (/\b(bath ?robes?|dressing gowns?|robes?)\b/i.test(n)) return sub('Bathrobe');
  if (/\bbath mats?\b/i.test(n)) return sub('Bath Mat');
  if (/\b(duvet covers?|pillow ?cases?|pillowslips?|sheets?|valances?|bed ?sets?|bedding sets?|bedding)\b/i.test(n)) return sub(/\bpillow ?cases?|pillowslips?\b/i.test(n) ? 'Bed Linen' : 'Bed Sheet');
  if (/\b(duvets?|quilts?|blankets?|throws?)\b/i.test(n)) return sub('Duvet');
  if (/\bpillows?\b/i.test(n)) return sub('Pillow');
  if (/\b(towels?|bath sheets?|face cloths?|flannels?|towelling)\b/i.test(n)) return sub('Towel');
  return { reject: 'not bedding or bath' };
}
