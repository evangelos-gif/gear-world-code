// Import rules for Spartoo BE (Awin 8299, feed 31087, spartoo.be, euros, Dutch names) on Men's Gear World (men's shoes,
// clothes, bags, perfume and watches) and Kids' Gear World (boys' and girls' shoes, clothes and school bags).
// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50»), chat 3, list
// tools/massive/wave-g-1203.json (lessons L267). Feed of 1 Dec 2026: 998,060 rows (one per size), about 75,000 men's and
// 34,000 children's pages; the women's (dames, ?sx=F) stay out until Women's Gear World's lines are ready (L193).
// Placed by the shop's folder (lib/spartoo.mjs). Belgium only, in Dutch (sites/_shared/wave-g.js).
import { spartooShop } from './lib/spartoo.mjs';

const S = spartooShop({ key: 'we-spartoo-be', advertiserId: 8299, retailer: 'Spartoo BE', host: 'spartoo.be', file: 'AWIN_8299_31087' });
export const RULES = S.RULES;
export const feedFiles = S.feedFiles;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
