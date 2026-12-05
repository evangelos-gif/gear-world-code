// Wave H part 4 (chat 3, Sat 5 Dec 2026, lessons L272): Adtraction UK feeds downloaded the same morning (09:36, 29 feeds,
// 313,346 products; programmes of channel 2130571848). Adtraction programmes go only on the 6 legacy sites (L259). A UK shop:
// no delivery line, no ALL UPDATES before the import.
// MGM Timber (Adtraction 2039701509, mgmtimber.co.uk, pounds) on Construction and Garden Gear World. Feed of 5 Dec 2026: 8,597
// rows, 8,170 pages, all in stock, mostly in "Shop by Brand" folders: internal doors (LPD, Deanta, Finewood), garden sheds and
// fencing (Forest Garden, Rowlinson), TIMco fixings, flooring, cladding and timber, ladders (Lyte), tools (JCB, Stanley,
// Hyundai), Velux windows. The brand folder says little, so the name decides (lib/builders-merchant.mjs). "Test Product" out.
import { noSale } from './lib/wave-a.mjs';
import { builderPlace } from './lib/builders-merchant.mjs';

export const RULES = { key: 'ca-mgmtimber-uk', network: 'adtraction', advertiserId: 2039701509, retailer: 'MGM Timber', currency: 'GBP',
  shop: /^https:\/\/(www\.)?mgmtimber\.co\.uk\//i, sites: ['cgw', 'ggw'], minPrice: 3, maxPrice: 15000, maxPerSubcategory: 3000 };

export const displayName = name => noSale(String(name || '').trim());
// "Root Catalog - Default Category - Shop by Brand - Forest Garden Products" -> "Shop by Brand - Forest Garden Products".
const folder = f => String(f || '').split(' - ').slice(2).join(' - ');
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n || /^test product$/i.test(n)) return { reject: 'no name or test product' };
  const f = folder(feedCategory);
  const brandGarden = /forest garden|rowlinson|sheds diy|readymade gates|garden sales|garden & landscaping|perform panel/i.test(f) ? ' garden' : '';
  const brandTools = /jcb tools|stanley|hyundai/i.test(f) ? ' hand tools' : '';
  // Armorgard site storage and Lyte towers and ladders are site equipment, not hand tools.
  if (/armorgard/i.test(f)) return { site: 'cgw', siteCategory: 'Site Equipment', subcategory: 'Storage & Site Containers', name: n };
  if (/lyte ladders/i.test(f)) return { site: 'cgw', siteCategory: 'Site Equipment', subcategory: 'Site Equipment', name: n };
  const p = builderPlace(n, `${f}${brandGarden}${brandTools}`);
  if (p.reject && brandTools) return { site: 'cgw', siteCategory: /hyundai/i.test(f) ? 'Power Tools' : 'Hand Tools', subcategory: /hyundai/i.test(f) ? 'Power Tools' : 'Hand Tools', name: n };
  if (p.reject && /doors/i.test(f)) return { site: 'cgw', siteCategory: 'Site Equipment', subcategory: 'DIY', name: n };
  if (p.reject) return p;
  return { ...p, name: n };
}
