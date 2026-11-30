// Lessons L257 (chat 3, 30 Nov 2026): Players Couture prints real people, clubs, leagues and film, TV and game characters
// on clothing. Selling it is the shop's business, but listing it is "using the sign in advertising" (Trade Marks Act 1994
// s.10(4)(d)) and the Awin publisher terms make the publisher, not the shop, answer for its pages. Only the shop's own
// designs come in. These names are from the feeds of 29-30 Nov 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PC from '../../tools/import-rules/wd-playerscouture-uk.mjs';

const place = (name, feedCategory = '') => {
  const c = PC.classify({ name, feedCategory });
  return c.reject ? 'REJECT' : `${c.siteCategory} > ${c.subcategory}`;
};

test('Players Couture: only the shop\'s own designs, on Men\'s Gear World', () => {
  assert.equal(PC.RULES.sites.join(), 'mgw');
  assert.equal(PC.RULES.sameNameCheapest, true);
  for (const n of ["Striker Men's Hoodie | Players Couture | Football Streetwear", "Essentials Collection Men's Red Sports T-Shirt | Players Couture | Fan Fashion",
    "Player One Men's T-Shirt | Players Couture | Gaming Streetwear", "Centre Forward Men's Hoodie - Navy S"]) {
    assert.notEqual(place(n, "Mens Hoodie"), 'REJECT', n);
  }
  assert.equal(PC.displayName("Striker Men's Hoodie | Players Couture | Football Streetwear"), "Striker Men's Hoodie");
  assert.equal(PC.displayName("Centre Forward Men's Hoodie - Navy S"), "Centre Forward Men's Hoodie");
});

test('Players Couture: no real person, club, league, competition, character, parody logo or gift card', () => {
  for (const n of ["Luis Figo Men's Hoodie | Football Streetwear | Players Couture", "Real Madrid Kids T-Shirt | Players Couture | Football Fanwear",
    "Tampa Bay Buccaneers Classic Club Colours Men's Hoodie | Players Couture | American Football Fanwear",
    "Austria Football World Cup 8-Bit Men's Hoodie | Players Couture | Football Clothing", "Sonic The Hedgehog Men's T-Shirt | Players Couture | Gaming Streetwear",
    "Squid Game Men's Hoodie | Players Couture | TV Series Streetwear", "Captain America Men's Hoodie | Players Couture", "Footy Logo Men's Hoodie",
    "Football Logo Men's Hoodie", "Players Couture Gift Card", "Amanda Holden Men's T-Shirt - White S", "Northampton Men's T-Shirt | Football Fan Gear | Players Couture"]) {
    assert.equal(place(n, 'Mens Hoodie'), 'REJECT', n);
  }
  assert.equal(place("Striker Kids Hoodie | Players Couture", 'Kids Hoodie'), 'REJECT');
});

import * as GLOW from '../../tools/import-rules/wd-glowcompany-uk.mjs';
import { readFileSync } from 'node:fs';

test('The Glow Company: home lights and decoration on Home Gear World, no toys, baby, pet, battery or party items', () => {
  const g = (name, feedCategory = '') => { const c = GLOW.classify({ name, feedCategory }); return c.reject ? 'REJECT' : `${c.siteCategory} > ${c.subcategory}`; };
  assert.equal(GLOW.RULES.sites.join(), 'hgw');
  assert.equal(g('200 LED Warm White Solar String Lights', 'Solar Fairy Lights'), 'Lighting > Garden Light');
  assert.equal(g('Tropical Fish Colour Changing Bubble Lamp', 'Mood Lights'), 'Lighting > Table Lamp');
  assert.equal(g('Meteor &amp; Galaxy Projector', 'Disco Lights'), 'Lighting > Party & Projector Lights');
  for (const [n, f] of [['5PK Hullabaloo Baby Socks 1-2 Years by Cucamelon', 'Baby & Toddler'], ['CR2016 Battery (5 Pack)', 'Batteries'], ['Sparkly Unicorn Party Hats', 'Decorations'],
    ['Sensory Mood Discovery LED Table', 'LED Light Furniture'], ['Warmies Microwave Hugs Dinosaurs', 'Romantic Glow'], ['Rainbow Friends - Colour &amp; Customise Unicorn by CRATEIT - C1130', 'Arts and Crafts']]) {
    assert.equal(g(n, f), 'REJECT', n);
  }
});

test('Tyres UK: on Car Gear World as UK tyres (the Neumaticos.es feed layout), no delivery line', () => {
  const src = JSON.parse(readFileSync(new URL('../../sites/agw/sources.json', import.meta.url), 'utf8')).sources.find(s => s.advertiserId === 12715);
  assert.ok(src);
  assert.equal(src.retailer, 'Tyres UK');
  assert.equal(src.currency, 'GBP');
  assert.equal(src.tyreNames, true);
  assert.deepEqual(src.feedIds, [93988]);
  assert.equal(readFileSync(new URL('../../sites/agw/site.config.js', import.meta.url), 'utf8').includes("'Tyres UK'"), false);
});

import * as MID_UK2 from '../../tools/import-rules/wd-madeindesign-uk.mjs';
import * as MID_FR2 from '../../tools/import-rules/wd-madeindesign-fr.mjs';
import * as WF2 from '../../tools/import-rules/wd-weirdfish-uk.mjs';

test('Plans of 30 Nov 2026 (L257): the small misplacements found in the import report', () => {
  const at = (rules, name, feedCategory = '') => { const c = rules.classify({ name, feedCategory }); return c.reject ? `REJECT: ${c.reject}` : `${c.siteCategory} > ${c.subcategory}`; };
  assert.equal(at(MID_UK2, 'Kartell - Desk clock Tic & Tac - Black - ABS - Designer Philippe STARCK with Eugeni QUITLLET'), 'Home Decor > Clock');
  assert.equal(at(MID_UK2, 'STUDIO ABOUT - Luminous garland Flex - Red - Silicone - Designer Mikkel Lang Mikkelsen', 'Home & Garden|Lighting'), 'Lighting > Lighting Accessories');
  assert.match(at(MID_UK2, 'BUSINESS & PLEASURE - Round table Al Fresco - White - Steel'), /^REJECT: outdoor/);
  assert.match(at(MID_FR2, 'Kartell - Chauffeuse convertible Trix - Beige - Tissu outdoor - Designer Piero Lissoni'), /^REJECT: outdoor/);
  assert.match(at(MID_FR2, "Hay - Table d'appoint pliante OUTDOOR MARKET - Bois naturel - Hêtre certifié FSC - Designer Jasper Morrison"), /^REJECT: outdoor/);
  assert.equal(at(MID_FR2, 'Alessi - Distributeur de capsules de café Plissé - Noir - Résine thermoplastique - Designer Michele de Lucchi'), 'Kitchen & Dining > Food Storage');
  assert.equal(at(WF2, 'Weird Fish Newark 1/4 Zip Grid Fleece Ecru Size 2XL', 'men men all-mens men fleeces'), 'Clothing > Sweatshirts');
  assert.equal(at(GLOW, '2PK Blob Lava Lamp Bulbs 25W G9', 'Lava Lamps'), 'Lighting > Light Bulb');
  assert.equal(at(GLOW, 'Long Hot Water Bottle with Sherpa Cover 2L', 'Living'), 'Home Decor > Throw');
  for (const n of ['2PK Vehicle Roller Blinds - Keeps Your Car Cool and Comfortable', 'White LED Umbrella Key Holder', 'Giant 50cm Glow Chandelier Sticker', 'Mirrorball Mains Motor up to 3kg 151.611', 'Kindling Wood Carrier (FF499)']) {
    assert.match(at(GLOW, n, 'Decorations'), /^REJECT/, n);
  }
});
