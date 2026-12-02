// Import rules for Spartoo NL (Awin 8412, feed 113551, spartoo.nl, euros, Dutch names) on Men's Gear World and Kids' Gear
// World, as Spartoo BE (lib/spartoo.mjs). Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block
// «1/12 ~22:50»), chat 3, list tools/massive/wave-g-1203.json (lessons L267). Feed of 1 Dec 2026: 91,220 rows (one per
// size), about 5,500 men's and 10,000 children's pages; its folders are only in merchant_product_category_path (rowInfo).
// The women's (?sx=F) stay out until Women's Gear World's lines are ready (L193). The Netherlands only, in Dutch
// (sites/_shared/wave-g.js).
import { spartooShop } from './lib/spartoo.mjs';

const S = spartooShop({ key: 'we-spartoo-nl', advertiserId: 8412, retailer: 'Spartoo NL', host: 'spartoo.nl', file: 'AWIN_8412_113551' });
export const RULES = S.RULES;
export const feedFiles = S.feedFiles;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
