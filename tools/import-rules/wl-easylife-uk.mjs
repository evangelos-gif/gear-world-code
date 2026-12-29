// Easylife (Awin advertiser 6396, feed 116407, easylife.co.uk, pounds) on Home Gear World
// (wave L1, chat 3, 29 Dec 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»).
// Approved 28 Dec 2026. Feed of 29 Dec 2026: 729 rows of a UK catalogue shop. Only its home goods: sofa and chair covers,
// bedspreads, throws, rugs, mats, cleaning, kitchen, airers, lights and small furniture, by name and folder. Health and wellness
// (CBD, supplements, hearing, incontinence, mobility, massagers), adult items, books, phones, clothes and the
// garden stay out. A UK shop: the sites' default is GB, no delivery line.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const HEALTH = /Health|Wellness|Wellbeing|Incontinence|Mobility|Hearing|Pain/i;
const NOT = W(['cbd', 'cannabis', 'vibrator', 'clitoral', 'supplements?', 'capsules?', 'tablets?', 'gummies', 'patch', 'patches', 'cream', 'prostate', 'bladder', 'denture',
  'hearing', 'insoles?', 'incontinence', 'compression', 'magnetic', 'copper fit', 'diabetic', 'rollator', 'wheelchair', 'walking stick', 'pill', 'circulation', 'slimming', 'massager',
  'book', 'phone', 'torch', 'watch', 'socks?', 'bras?', 'underwear', 'boxers', 'briefs', 'boots', 'slippers', 'slides', 'shoes', 'beanie', 'hats?', 'scarf', 'scarves', 'wallet', 'skirt', 'skort',
  'pajama', 'nightdress', 'tights', 'belt', 'suspenders', 'umbrella', 'glasses', 'refills?', 'spare', 'car', 'steering', 'garden', 'lawn', 'hose', 'fence', 'parasol', 'patio', 'pond', 'solar', 'pest',
  'bark', 'bird', 'planter', 'awning', 'serum', 'tonic', 'lingette', 'joint', 'back support', 'relief', 'leaf blower', 'paper liner', 'gift box', 'xmas-trees storage bag']);
const S = hgwEnShop({
  key: 'wl-easylife-uk', advertiserId: 6396, retailer: 'Easylife', currency: 'GBP', shop: shopOf('easylife.co.uk'),
  minPrice: 5, maxPrice: 400, maxPerSubcategory: 300, joinSameName: true,
  before: [
    ['Bedding & Bath', 'Mattress Protector', W(['bed protector'])],
    ['Cleaning & Laundry', 'Bins & Bin Bags', W(['tea bag bin'])],
    ['Kitchen & Dining', 'Cookware', W(['microwave (?:chip|grill|grill-) ?pan.*', 'frying pans', 'splatter.*', 'egg poacher'])],
    ['Bedding & Bath', 'Bedspread', W(['bedspreads?'])],
    ['Home Decor', 'Cushion', W(['booster cushions?'])],
    ['Furniture', 'Sofa Cover', W(['furniture protector', 'recliner protector', 'sofa protector', 'sofa covers?', 'seat covers?', 'slip covers?', 'recliner cover', 'stretch cover(?:/valance)?', 'valance stretch cover', 'armrest covers', 'reversible furniture.*'])],
    ['Home Decor', 'Rug', W(['rugs?', 'entry mat', 'dirt trapper mat', 'door mat'])]
  ]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
// parent_product_id holds the FOLDER here («Household & Home > Cleaning», 195 rows «0»): grouping by it made 84 cards of
// 434 pages (dry run of 29 Dec 2026). One card per page instead.
export function productKey(get) { return String(get('merchant_deep_link') || '').split('?')[0]; }
export function classify(args) {
  if (HEALTH.test(args.feedCategory || '')) return { reject: 'health or wellness (never on the sites)' };
  if (/Fashion|Garden|Motoring|Gadgets/i.test(args.feedCategory || '')) return { reject: 'clothes, garden or gadgets of this shop' };
  if (NOT.test(args.name || '')) return { reject: 'health, clothes, garden or not a home product' };
  return S.classify(args);
}
