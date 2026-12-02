// Lessons L259 (chat 3, 1 Dec 2026, «ΕΝΤΟΛΗ ΗΜΕΡΑΣ» of chat 7): the rules of wave E keep each shop to what its site lists.
// The names are from the feeds on the PC on 1 Dec 2026 (staged copies).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as VISTA from '../../tools/import-rules/we-vistaexpert-uk.mjs';
import * as OTTICA from '../../tools/import-rules/we-otticanet-uk.mjs';
import * as LINDEX from '../../tools/import-rules/we-lindex-uk.mjs';
import * as NINGO from '../../tools/import-rules/we-ningo-us.mjs';
import * as NORBRECK from '../../tools/import-rules/we-norbreck-uk.mjs';
import * as AGADON from '../../tools/import-rules/we-agadon-uk.mjs';
import * as JOWISSA from '../../tools/import-rules/we-jowissa-uk.mjs';
import * as BAREKIND from '../../tools/import-rules/we-barekind-uk.mjs';
import * as RASEN from '../../tools/import-rules/we-rasendoktor-de.mjs';
import * as TRAMP from '../../tools/import-rules/we-northtrampoline-uk.mjs';
import { CAR_TYRE_CATEGORY, networkShopId } from '../../tools/tgw-import-plan.mjs';

const place = (R, name, feedCategory = '') => {
  const c = R.classify({ name, feedCategory });
  return c.reject ? 'REJECT' : `${c.site} ${c.siteCategory} > ${c.subcategory}`;
};

test('L259: Vista Expert and Otticanet: only the men\'s sunglasses, on MGW', () => {
  assert.equal(place(VISTA, 'Polo Ralph Lauren PH4183U 5057/3 Man Sunglasses Injected Turtle Transparent Pantos Normal', 'Sunglasses'), 'mgw Bags & Accessories > Sunglasses');
  assert.equal(VISTA.displayName('Polo Ralph Lauren PH4183U 5057/3 Man Sunglasses Injected Turtle Transparent Pantos Normal'), 'Polo Ralph Lauren PH4183U 5057/3 Sunglasses');
  assert.equal(place(VISTA, 'Guess GU2834 50 Woman Optical frames Acetate Brown Round Normal', 'Optical frames'), 'REJECT');
  assert.equal(place(VISTA, 'Guess GU7883 21C Woman Sunglasses Metal Gold Squared Normal', 'Sunglasses'), 'REJECT');
  assert.equal(place(OTTICA, 'Polo Ralph Lauren Ph 4212 Sunglasses Men Green Rectangle Green 55mm', 'sunglasses'), 'mgw Bags & Accessories > Sunglasses');
  assert.equal(OTTICA.displayName('Polo Ralph Lauren Ph 4212 Sunglasses Men Green Rectangle Green 55mm'), 'Polo Ralph Lauren Ph 4212 Sunglasses Men Green Rectangle Green');
  assert.equal(place(OTTICA, 'Mykita Nukka Eyeglasses Unisex Grey Pantos', 'eyeglasses'), 'REJECT');
  assert.equal(place(OTTICA, 'Gucci Gg1234s Sunglasses Women Black Cat Eye Grey 54mm', 'sunglasses'), 'REJECT');
  for (const R of [VISTA, OTTICA]) { assert.equal(R.RULES.network, 'adtraction'); assert.deepEqual(R.RULES.sites, ['mgw']); }
});

test('L259: Lindex UK: only its children\'s and baby folders, on KGW', () => {
  assert.equal(place(LINDEX, 'Quilted jacket', 'Kids Wear - Outdoor Wear - Outdoor Coat > Jacket'), 'kgw Clothing > Clothing');
  assert.equal(place(LINDEX, 'Woven pyjama set', 'Kids Wear - Night Wear - Pyjama set'), 'kgw Clothing > Nightwear & Loungewear');
  assert.equal(place(LINDEX, '3-pack Fall Guys socks', 'Kids Wear - Stockings - Sock'), 'kgw Clothing > Socks');
  assert.equal(place(LINDEX, 'Wrap bodysuit', 'Baby Wear - Underwear - Body'), 'kgw Clothing > Clothing');
  assert.equal(place(LINDEX, 'Period panty with medium absorbency', 'Lingerie - Underwear - Brief > Pants'), 'REJECT');
  assert.equal(place(LINDEX, 'Top with off shoulder design', 'Womens Wear - Indoor Wear - Top'), 'REJECT');
});

test('L259: work footwear, radiators, bathrooms, watches, socks, lawn care and trampolines go to their own places', () => {
  assert.equal(place(NINGO, "Men's HeritageForge Safety Boots"), 'cgw Safety Boots > Safety Boots');
  assert.equal(place(NINGO, "Men's Non Slip Kitchen Shoes"), 'cgw Safety Boots > Safety Shoes');
  assert.equal(place(NINGO, "Women's Casual Sneakers"), 'REJECT');
  assert.equal(place(AGADON, 'Panio Vertical Designer Radiator White - 1200 x 595 - White', 'Designer Radiators - Vertical Designer Radiators'), 'hgw Home Appliances > Heater');
  assert.equal(place(AGADON, 'Thermostatic Radiator Valve Set - Chrome', 'Designer Radiators - Radiator Valves'), 'REJECT');
  assert.equal(place(NORBRECK, 'Sonas Alita Round Thermostatic Shower Kit Chrome'), 'hgw Bedding & Bath > Shower');
  assert.equal(place(NORBRECK, 'Imex Wall Hung Basin Vanity Unit 600mm Matt Black'), 'hgw Bedding & Bath > Bathroom Furniture');
  assert.equal(place(NORBRECK, 'Sonas Back to Wall Toilet Pan with Soft Close Seat'), 'REJECT');
  assert.equal(place(JOWISSA, "Jowissa LeWy 15 Swiss Men's Watch J7.109.L"), "mgw Watches > Men's Watches");
  assert.equal(place(JOWISSA, 'Jowissa AnWy Swiss Ladies Watch J6.222.M'), 'REJECT');
  assert.equal(place(BAREKIND, 'Save the Turtles Bamboo Socks | UK Adult 7-11'), 'mgw Clothing > Socks');
  assert.equal(BAREKIND.displayName('Save the Turtles Bamboo Socks | UK Adult 7-11'), 'Save the Turtles Bamboo Socks');
  assert.equal(place(BAREKIND, 'Save the Turtles Bamboo Socks | UK Kids 9-12'), 'REJECT');
  // The placement of 1 Dec 2026 (classifyOpen); since 3 Dec 2026 classify rejects everything (Awin suspension, L225, L267).
  assert.match(RASEN.classify({ name: 'Rasendoktor Professional Dünger', feedCategory: 'Fertilizers' }).reject, /programme closed/);
  assert.equal(place({ classify: RASEN.classifyOpen }, 'Rasendoktor Professional Dünger Herbst-DG Protect', 'Home & Garden > Lawn & Garden > Gardening > Fertilizers'), 'ggw Plants, Growing & Garden Care > Plant feed');
  assert.equal(place({ classify: RASEN.classifyOpen }, 'Rasendoktor Unkrautvernichter', 'Home & Garden > Lawn & Garden > Gardening > Herbicides'), 'REJECT');
  assert.equal(place(TRAMP, 'North Pioneer Trampoline Rectangular / 12ft x 8ft / Trampoline'), 'kgw Sports & Outdoors > Trampolines');
  assert.equal(place(TRAMP, 'North Weed Membrane'), 'REJECT');
});

test('L259: Portuguese car tyre folders are car tyres; Adtraction numbers do not fit the new engine', () => {
  for (const f of ['Pneus de Verão', 'Pneus de Inverno', 'Pneus para todas as estações']) assert.ok(CAR_TYRE_CATEGORY.test(f), f);
  assert.ok(!CAR_TYRE_CATEGORY.test('Pneus de motociclos'));
  assert.equal(networkShopId('adtraction', 1840836743), 0);
});
