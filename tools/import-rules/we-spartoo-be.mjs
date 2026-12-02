// Import rules for Spartoo BE (Awin 8299, feed 115334 since 3 Dec 2026, spartoo.be, euros, Dutch names) on Men's Gear World (men's shoes,
// clothes, bags, perfume and watches) and Kids' Gear World (boys' and girls' shoes, clothes and school bags).
// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50»), chat 3, list
// tools/massive/wave-g-1203.json (lessons L267). Feed of 1 Dec 2026: 998,060 rows (one per size), about 75,000 men's and
// 34,000 children's pages; the women's (dames, ?sx=F) stay out until Women's Gear World's lines are ready (L193).
// Placed by the shop's folder (lib/spartoo.mjs). Belgium only, in Dutch (sites/_shared/wave-g.js).
// FEED (L238, L267): the import of 2 Dec 2026 read feed 31087, which Awin has not refreshed since 16 Oct 2026 (its prices
// were up to 7 weeks old: Converse CHUCK TAYLOR CORE HI 56.25 there, 52.50 in the fresh feeds). Feed 115334 is the same
// Dutch catalogue (the same folders with heren/jongens/meisjes, the same pages and ?sx=, so the same cards), refreshed
// daily by Awin (197,435 rows on 2 Dec 2026, prices up to 90 euros); the next import updates the cards it has and hides
// the others (gone from the feed).
import { spartooShop } from './lib/spartoo.mjs';

const S = spartooShop({ key: 'we-spartoo-be', advertiserId: 8299, retailer: 'Spartoo BE', host: 'spartoo.be', file: 'AWIN_8299_115334' });
export const RULES = S.RULES;
export const feedFiles = S.feedFiles;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
