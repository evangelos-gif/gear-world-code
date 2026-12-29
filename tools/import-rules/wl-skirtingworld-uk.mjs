// Skirting World (Rakuten Advertising MID 54182, mdfskirtingworld.co.uk, pounds) on Construction Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Catalogue of 6 Dec 2026: 12,606 rows, one per size and finish, of 712 pages: MDF and pine skirting boards, architraves, window
// boards, shelves and a few doors. One card per page. Waited for Rakuten rules since wave D. A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';
import { builderPlace } from './lib/builders-merchant.mjs';

export const RULES = rulesOf({ key: 'wl-skirtingworld-uk', network: 'rakuten', advertiserId: 54182, retailer: 'Skirting World', currency: 'GBP',
  shop: shopOf('mdfskirtingworld.co.uk'), sites: ['cgw'], minPrice: 3, maxPrice: 600 });
export const displayName = name => noSale(clean(name));
export const productKey = get => String(get('merchant_deep_link') || '').split('?')[0];
export function classify({ name }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (/sample/i.test(n)) return { reject: 'sample' };
  const p = builderPlace(n, 'Timber > MDF, skirting and mouldings');
  return p.reject ? p : p.site === 'cgw' ? { ...p, name: n } : { reject: 'not a Construction Gear World product' };
}
