// Levi's (Daisycon 19949 "Levi's (EU)", Dutch names, euros) on Women's, Men's and Kids' Gear World. Feed of 6 Dec 2026: 17,816 rows, one per
// size ("Levi's 501 Relaxed Jeans - Men's - 28X32 - Lichte wassing / Fo"); rows with no name ("Levi's - unisex - M") stay out. Its link hides the
// page, so one card per style and colour: the first 9 signs of its number. levi.com/NL delivers in the Netherlands and Belgium.
// Wave L3 (chat 3, 30 Dec 2026, lessons L396). Shown only where it delivers, in its language (sites/_shared/wave-l.js).
import { fashionShop } from './lib/eu-fashion.mjs';

// "Levi's <what> - Men's - <size> - <colour> / <shop's colour>" -> [what, "Men's", size, colour]; "<what> - Set van 2" is one name.
const parts = name => {
  const p = String(name || '').replace(/^Levi's\s*/i, '').split(/\s+- /).map(s => s.trim());
  const i = p.findIndex(x => /^(?:(?:wo)?men's|(?:girl|boy)'s|unisex)$/i.test(x));
  return i > 0 ? [p.slice(0, i).join(' - '), ...p.slice(i)] : p;
};

const S = fashionShop({ key: 'wl-levis-nl', advertiserId: 19949, retailer: 'Levis NL', shopUrl: 'https://www.levi.com/NL/nl_NL/', sites: ['wgw', 'mgw', 'kgw'],
  keyOf: get => String(get('merchant_product_id') || '').slice(0, 9),
  cut: name => { const [what, , , colour] = parts(name); return `Levi's ${what}${colour ? ` - ${colour.split(' / ')[0]}` : ''}`; }, placeName: name => parts(name).slice(0, 2).join(' '), bare: /^Levi's(?: -.*)?$/i, unisex: 'm' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
