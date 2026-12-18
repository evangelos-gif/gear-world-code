// Salontopper.nl (Daisycon programme 12554, salontopper.nl, euros) on Women's Gear World (wave K2, chat 3, 18 Dec 2026,
// lessons L288; owner 15/12: «να μπουν όλα» for the Netherlands and the other countries of the list; row 224 of
// «Λείπουν 25-11», tools/massive/wave-a-1126.json). Feed of 18 Dec 2026: 28,727 rows (19,102 in stock), a Dutch salon
// supplier (Peggy Sage, Sibel, Wella Professionals, Goldwell, CND, Artdeco), with Dutch folders («Gezondheid en
// persoonlijke verzorging|Persoonlijke verzorging|Haarverzorging|Haarkleurmiddelen», «…|Cosmetica|Nagelverzorging»).
// The folder places each row in WGW's own beauty groups (L56): nails, hair care (colours, shampoo, styling), hair tools
// (dryers, straighteners, scissors), skincare, make-up, beauty tools, fragrance, bath and body, hair removal, extensions.
// Shaving, clippers and aftershave (men's), candles, furniture, spray-tan tents, salon equipment, pets, baby and dental
// care stay out. At most 3,000 per group. Shown only in the Netherlands, in Dutch (sites/_shared/wave-k.js).
import { legacyB } from './lib/wave-b.mjs';

const B = 'Beauty & Fragrances';
const S = legacyB({
  key: 'wk-salontopper-nl', network: 'daisycon', advertiserId: 12554, retailer: 'Salontopper NL', site: 'wgw', language: 'nl',
  shopUrl: 'https://www.salontopper.nl/', minPrice: 3, maxPrice: 1500, maxPerSubcategory: 3000,
  pathPlaces: [
    [/Interieurparfums|Meubelen|Spraytan|Zakelijk en industrieel|huisdieren|Baby en peuter|Mondverzorging|Handdoeken|Accessoires voor bedden|Scheren en gezichtsbeharing\|(?!Ontharing)|Tondeuses|Aftershave|Scheerschuim/i, null, null],
    [/Nagelverzorging/i, B, 'Nails'],
    [/Ontharing/i, B, 'Hair removal'],
    [/Extensions/i, B, 'Wigs & Hair Extensions'],
    [/Haarstylingsapparaten|Kappersscharen|Accessoires voor haarstylingsapparaten/i, B, 'Hair tools'],
    [/Haarverzorging|Haaraccessoires|Haarkleur/i, B, 'Hair care'],
    [/Cosmetische hulpmiddelen|Make-upkoffers|Reinigingsproducten voor cosmetische/i, B, 'Beauty tools'],
    [/Make-up|Oogschaduw|Lipstick|Mascara|Foundation|Eyeliner|Rouge|Concealer/i, B, 'Make-up'],
    [/(?<!Interieur)Parfum/i, B, 'Fragrance'],
    [/Bad en lichaam|Deodorant|Voetverzorging/i, B, 'Bath & body'],
    [/Huidverzorging/i, B, 'Skincare']
  ],
  pathOnly: 'not in a beauty folder of this shop (shaving, salon furniture, candles, pets ...)'
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const rowInfo = S.rowInfo;
export function classify(args) {
  const c = S.classify(args);
  if (!c.reject && !c.siteCategory) return { reject: 'not a beauty product of WGW (shaving, salon furniture, candles, pets ...)' };
  return c.reject ? c : { site: c.site, siteCategory: c.siteCategory, subcategory: c.subcategory, name: c.name };
}
