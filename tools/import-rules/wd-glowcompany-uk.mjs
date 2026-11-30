// Import rules for The Glow Company UK (Awin programme 3564, glow.co.uk) on Home Gear World.
// Next wave after «Αχρησιμοποίητα 29-11» (the owner, 30 Nov 2026: «ναι 3», the Thursday 3 Dec paste), chat 3 (lessons L257).
// Feed of 22 Nov 2026: 1,468 rows in pounds: fairy and mood lights, lava lamps, night lights, solar garden lights,
// lanterns, candles and home decoration, but also toys, baby clothes, pet toys, batteries, party and craft items: those
// stay out (the folder or the name says so). The UK default: no delivery line.
import { hgwEnShop, shopOf, W } from './lib/wave-a.mjs';

const OUT = /\b(?:toys? for children|toys?|baby|toddler|socks?|glow for pets|pets?|dogs? toys?|batter(?:y|ies)(?: pack)?|cr\d{4}|party hats?|party bags?|arts? and crafts|colour (?:&|and) customise|stocking fillers|easter gifts|glow sticks?|glow camping|bangles?|bracelets?|necklaces?|incense|therapy pods?|sensory|tuff tables?|light tables?|warmies|crayons?|make-?up|balloons?|juggling|unicorns?|clamp on|vehicle|car seat|key holder|stickers?|activity wall panels?|motor|kindling|sequin wall|tents?)\b/i;
const S = hgwEnShop({
  key: 'wd-glowcompany-uk', advertiserId: 3564, retailer: 'The Glow Company UK', currency: 'GBP',
  shop: shopOf('glow.co.uk'), minPrice: 4, maxPrice: 600,
  cut: /\s+by\s+[A-Z][\w&' ]+(?:\s+-\s+\w+)?$/,
  only: { test: s => !OUT.test(String(s).replace(/&amp;/g, '&')) },
  onlyWhy: "a toy, baby, pet, battery, party, craft or gift item (Home Gear World lists the home items)",
  before: [
    ['Lighting', 'Garden Light', W(['solar(?: powered)?', 'garden stake lights?', 'path lights?'])],
    ['Lighting', 'Party & Projector Lights', W(['disco(?: lights?)?', 'projectors?', 'mirror balls?', 'party lights?', 'strobe', 'par cans?', 'uv lights?'])],
    ['Lighting', 'LED Strip Lights', W(['led strip lights?', 'strip lights?'])],
    ['Lighting', 'Light Bulb', W(['bulbs?'])],
    ['Home Decor', 'Throw', W(['hot water bottles?'])],
    ['Lighting', 'Table Lamp', W(['lava lamps?', 'bubble lamps?', 'mood lamps?', 'motion lamps?', 'plasma balls?', 'table lamps?'])],
    ['Lighting', 'Lighting Accessories', W(['fairy lights?', 'string lights?', 'tree lights?', 'flame lights?', 'cluster lights?', 'curtain lights?', 'waterfall', 'icicle lights?', 'night ?lights?', 'tea lights?', 'led candles?', 'flameless candles?', 'mood lights?', 'colou?r chang(?:e|ing)', 'treebrights', 'festoon(?: lights?| transformer)?', 'water ball'])],
  ],
});
export const RULES = S.RULES;
export const displayName = name => S.displayName(String(name || '').replace(/&amp;/g, '&'));
export const classify = ({ name, ...rest }) => S.classify({ name: String(name || '').replace(/&amp;/g, '&'), ...rest });
