// Import rules for Mijn Hummeltje NL (Daisycon programme 16616 "Mijn Hummeltje (NL)", euros) on Kids' Gear World —
// Priority B of «Λείπουν 28-11» (row 212), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 23,590 rows, about
// 2,250 shop pages of children's clothes, shoes and toys with Dutch names, every row in the folder "Educatief speelgoed"
// (lib/wave-b.mjs kidsShopGroup reads the name). The page address is only the shop's (Daisycon gives its path); the card's
// button is Daisycon's own link (L86). Shown only in the Netherlands, in Dutch (sites/_shared/wave-c.js).
import { kidsShopGroup } from './lib/wave-b.mjs';

const S = kidsShopGroup({ key: 'wb-mijnhummeltje-nl', advertiserId: 16616, retailer: 'Mijn Hummeltje NL', language: 'nl', shopUrl: 'https://mijn-hummeltje.nl/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
