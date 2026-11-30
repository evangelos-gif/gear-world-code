// Import rules for Furnidirect NL (Daisycon programme 18269, furnidirect.nl) on Home Gear World.
// «Αχρησιμοποίητα 29-11» second group (the approvals of 29-30 Nov 2026, approvals rows 1497-1577, chat 7: «όλα όσα λείπουν»), chat 3, 30 Nov 2026 (lessons L253).
// Approvals row 1563. Feed of 30 Nov 2026: 2,689 rows of furniture and decoration with Dutch names and Google folders (cabinets, dining chairs, rugs, coat racks). Shown only in the Netherlands, in Dutch (sites/_shared/wave-d.js).
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-furnidirect-nl', advertiserId: 18269, retailer: 'Furnidirect NL', language: 'nl',
  shopUrl: 'https://www.furnidirect.nl/', minPrice: 5, maxPrice: 4000,
  // Its own words first (lessons L254: in the import of 30 Nov 2026 shoe cabinets were sofas, bar stools dining chairs,
  // mirrors, clothes hangers and valet stands "Ornament" from its folder "Decoratie").
  namePlaces: [
    [/schoenenkast|schoenenrek|schoenenbank|schoenkast/i, 'Storage & Organisation', 'Shoe Rack'],
    [/barkruk|barstoel/i, 'Furniture', 'Bar Stool'],
    [/fauteuil|loungestoel/i, 'Furniture', 'Armchair'],
    [/eetkamerstoel|eetstoel/i, 'Furniture', 'Dining Chair'],
    [/(?<![\p{L}])kruk(?![\p{L}])|hocker|poef/iu, 'Furniture', 'Footstool'],
    [/spiegelkast|wastafelkast|badkamerkast|badmeubel|kolomkast/i, 'Bedding & Bath', 'Bathroom Furniture'],
    [/spiegel/i, 'Home Decor', 'Mirror'],
    [/garderobebank|halbank/i, 'Furniture', 'Bench'],
    [/halmeubel|garderobekast/i, 'Storage & Organisation', 'Storage Unit'],
    [/kledinghanger|dressboy|kapstok|garderobestandaard|jassenrek|wandhaak/i, 'Storage & Organisation', 'Coat Stand'],
    [/vloerkleed|tapijt|karpet/i, 'Home Decor', 'Rug'],
    [/tv-meubel|tv-kast|tv meubel|tv-dressoir/i, 'Furniture', 'TV Unit'],
    [/kantoorkast|archiefkast|ladeblok/i, 'Home Office', 'Filing Cabinet'],
    [/bijzettafel/i, 'Furniture', 'Side Table'],
    [/salontafel/i, 'Furniture', 'Coffee Table']
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export const classify = S.classify;
