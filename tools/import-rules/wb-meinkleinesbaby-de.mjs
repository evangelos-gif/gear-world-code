// Import rules for Mein kleines Baby DE (Daisycon programme 16824 "Mein kleines Baby (DE)", euros) on Kids' Gear World —
// Priority B of «Λείπουν 28-11» (row 209), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 22,352 rows, about
// 2,200 shop pages of children's clothes, shoes and toys with German names, every row in the folder "Lernspielzeug"
// (lib/wave-b.mjs kidsShopGroup reads the name). The page address is only the shop's (Daisycon gives its path); the card's
// button is Daisycon's own link (L86). Shown only in Germany, in German (sites/_shared/wave-c.js).
import { kidsShopGroup } from './lib/wave-b.mjs';

const S = kidsShopGroup({ key: 'wb-meinkleinesbaby-de', advertiserId: 16824, retailer: 'Mein kleines Baby DE', language: 'de', shopUrl: 'https://mein-kleines-baby.de/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
