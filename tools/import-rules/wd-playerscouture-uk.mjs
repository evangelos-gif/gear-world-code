// Import rules for Players Couture UK (Awin programme 125396, playerscouture.com) on Men's Gear World.
// Chat 3, 30 Nov 2026 (lessons L257). The owner asked whether we are covered because Players Couture sells and we only
// link. We are not: the Awin publisher terms make us warrant that our pages infringe nobody's rights and give us no
// warranty or indemnity for the shop's own material, and "using the sign in advertising" is itself an infringing act
// (Trade Marks Act 1994 s.10(4)(d)). Almost the whole feed (feeds 116118 + 118446, ~950,000 rows, ~13,500 designs) prints
// real people (footballers, boxers, actors, singers), clubs and leagues (Real Madrid, Juventus, NFL teams, the World Cup),
// and film, TV and game characters (Sonic, Squid Game, Chucky) on clothing without a stated licence: none of it is listed.
// Only the shop's OWN designs come in: the Essentials Collection and the plain word hoodies and T-shirts (Footballer,
// Striker, Goalkeeper ...). Men's sizes only (Kids' Gear World is not set up for this shop). Marvel names, "logo" parodies,
// FIFA and gift cards stay out. The sizes and colours of one design become one card.
import { rulesOf, shopOf, noSale, SERVICE, mgwFashion } from './lib/wave-a.mjs';

// The two feeds list the same design under two keys (a product number and a page link): one card per card name (L161).
export const RULES = Object.freeze({ ...rulesOf({ key: 'wd-playerscouture-uk', advertiserId: 125396, retailer: 'Players Couture UK', currency: 'GBP',
  shop: shopOf('playerscouture.com'), sites: ['mgw'], minPrice: 10, maxPrice: 150, maxPerSubcategory: 200, joinSameName: true, joinSameNameAcrossFeeds: true }),
  sameNameCheapest: true, sameNameCheapestReason: 'the same design in both feeds of the shop (kept once)' });

// The design words the shop uses for its own range: no person, club, league, competition or character.
const OWN = /^(?:essentials collection|player(?: one| two| 2| of the match)?|players club|gamer|baller|football|footballer|golfer|soccer player|defender|finisher|goalkeeper|midfielder|striker|cent(?:re|er) forward)\s+(?:men'?s|mens)\b/i;
const NOT_OWN = /\b(?:logo|fifa|marvel|captain (?:america|marvel|fantastic)|world cup|premier league|champions league|uefa|nfl|nba)\b/i;

export const displayName = name => noSale(String(name || '').split('|')[0]).replace(/\s+-\s+[^-]*$/, '').replace(/\s+/g, ' ').trim();

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(`${n} ${name}`)) return { reject: 'gift card or service' };
  if (NOT_OWN.test(String(name))) return { reject: 'a mark of someone else (L257)' };
  if (!OWN.test(n)) return { reject: "a real person, club, league or character without a stated licence (L257)" };
  if (/\bkids?\b|children/i.test(`${n} ${feedCategory}`)) return { reject: "kids' size (Kids' Gear World is not set up for this shop)" };
  const p = mgwFashion(n, feedCategory);
  if (!p) return { reject: "not men's clothing the site lists" };
  return { site: 'mgw', ...p, name: n };
}
