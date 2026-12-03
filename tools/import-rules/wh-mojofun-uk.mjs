// Import rules for MojoFun (Awin 58751, feed 87511, mojofun.co.uk, pounds) on Kids' Gear World (wave H, chat 3, 3 Dec 2026,
// lessons L272). Approved by Awin (download of 2 Dec 2026); feed of 437 rows (Mojo animal and dinosaur figures and playsets).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - Figures -> Toys & Games / Action & Toy Figures; playsets and sets -> Dolls, Playsets & Toy Figures (the site's own).
import { W, clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = {
  key: 'wh-mojofun-uk',
  advertiserId: 58751,
  retailer: 'MojoFun',
  currency: 'GBP',
  shop: /^https:\/\/(www\.)?mojofun\.co\.uk\//i,
  sites: ['kgw'],
  minPrice: 3,
  maxPrice: 200
};

export function displayBrand() { return 'Mojo'; }

export function classify({ name }) {
  const n = noSale(clean(name));
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  if (W(['playsets?', 'play sets?', 'sets?', 'packs?', 'collection', 'bundles?', 'pens?', 'barns?', 'farm ?yards?', 'stables?']).test(n))
    return { site: 'kgw', siteCategory: 'Toys & Games', subcategory: 'Dolls, Playsets & Toy Figures', name: n };
  return { site: 'kgw', siteCategory: 'Toys & Games', subcategory: 'Action & Toy Figures', name: n };
}
