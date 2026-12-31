// Import rules for Spartoo BE (Awin 8299, feed 120306 since 31 Dec 2026, spartoo.be, euros, Dutch names) on Men's Gear World (men's shoes,
// clothes, bags, perfume and watches) and Kids' Gear World (boys' and girls' shoes, clothes and school bags).
// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50»), chat 3, list
// tools/massive/wave-g-1203.json (lessons L267). Feed of 1 Dec 2026: 998,060 rows (one per size), about 75,000 men's and
// 34,000 children's pages; the women's (dames, ?sx=F) stay out until Women's Gear World's lines are ready (L193).
// Placed by the shop's folder (lib/spartoo.mjs). Belgium only, in Dutch (sites/_shared/wave-g.js).
// FEED (L238, L267): the import of 2 Dec 2026 read feed 31087, which Awin has not refreshed since 16 Oct 2026. Feed 20059
// is the same full Dutch catalogue of spartoo.be (the same pages and ?sx=, so the same cards), refreshed daily by Awin
// (901,457 rows and about 254,000 pages on 2 Dec 2026; 115334 has only about 54,000 of them, with the same prices). It
// writes only the last folder in merchant_category, so the full folder path is read first (lib/spartoo.mjs). The next
// import updates the cards it has and hides the others (gone from the feed). Awin's "language" column of a feed is not
// a guide here (it calls 31087 French and 20059 English; both are Dutch).
// Since 31 Dec 2026 (lessons L402): feed 120306 (304,810 rows, one per product page, 264,006 pages, the full folder path in
// merchant_category, the same page numbers and ?sx=, so the same cards). Feed 20059 fell to 183,573 rows on 30 Dec 2026, so
// the downloader kept the old copy and the freshness guard left the shop out of that night's import.
import { spartooShop } from './lib/spartoo.mjs';

const S = spartooShop({ key: 'we-spartoo-be', advertiserId: 8299, retailer: 'Spartoo BE', host: 'spartoo.be', file: 'AWIN_8299_120306' });
export const RULES = S.RULES;
export const feedFiles = S.feedFiles;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
