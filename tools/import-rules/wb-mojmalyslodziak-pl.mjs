// Import rules for Moj-Maly-Slodziak PL (Daisycon programme 19184 "Moj-Maly-Slodziak (PL)", zloty) on Kids' Gear World —
// Priority B of «Λείπουν 28-11» (row 216), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 22,427 rows, about
// 2,200 shop pages of children's clothes, shoes and toys with Polish names, every row in the folder "Zabawki edukacyjne"
// (lib/wave-b.mjs kidsShopGroup reads the name). The page address is only the shop's (Daisycon gives its path); the card's
// button is Daisycon's own link (L86). Shown only in Poland, in Polish (Daisycon says NL for its products, which is wrong for a Polish feed) (sites/_shared/wave-c.js).
import { kidsShopGroup } from './lib/wave-b.mjs';

const S = kidsShopGroup({ key: 'wb-mojmalyslodziak-pl', advertiserId: 19184, currency: 'PLN', retailer: 'Moj-Maly-Slodziak PL', language: 'pl', shopUrl: 'https://moj-maly-slodziak.pl/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
