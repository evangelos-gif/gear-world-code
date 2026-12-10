// Second command of 1 Dec 2026 (the extras of chat 7, chat 3, lessons L260): the we- rules of wave F place each shop
// where it belongs and keep out what the owner's rules and chat 7 keep out.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const load = k => import(`../../tools/import-rules/${k}.mjs`);

test('L260: X-Sense: one CJ catalogue, each country key takes only its own shop\'s rows', async () => {
  const us = await load('we-xsense-us'), de = await load('we-xsense-de'), fr = await load('we-xsense-fr');
  assert.equal(de.classify({ name: 'XS01-WX Smarter Rauchmelder, 1 Stück', brand: 'X-Sense DE' }).subcategory, 'Smoke Alarm');
  assert.match(us.classify({ name: 'XS01-WX Smarter Rauchmelder, 1 Stück', brand: 'X-Sense DE' }).reject, /other country/);
  assert.equal(us.classify({ name: 'XC0M-iR Smart Carbon Monoxide Alarm', brand: 'X-Sense US' }).subcategory, 'CO Alarm');
  assert.match(fr.classify({ name: 'SBS50 Station de base', brand: 'X-Sense FR' }).reject, /part|not an alarm/);
  assert.deepEqual([us.RULES.currency, de.RULES.currency, fr.RULES.currency], ['USD', 'EUR', 'EUR']);
});

test('L260: Machine Mart: workshop tools on CGW, powered garden machinery on GGW, bicycle items out', async () => {
  const m = await load('we-machinemart-uk');
  assert.equal(m.classify({ name: 'Clarke CHT268 Disc Brake Piston Spreader', feedCategory: 'Brake Service Tools' }).subcategory, 'Vehicle Servicing');
  assert.deepEqual(m.classify({ name: 'Clarke CMD10 Cordless Drill', feedCategory: 'Cordless Drills & Drill/Drivers' }).siteCategory, 'Power Tools');
  const g = m.classify({ name: 'Einhell petrol lawnmower', feedCategory: 'Powered Lawnmowers' });
  assert.deepEqual([g.site, g.siteCategory], ['ggw', 'Power Garden Tools']);
  assert.ok(m.classify({ name: 'Laser 8197 Cassette Lockring Tool', feedCategory: 'Bicycle Tools' }).reject);
});

test('L260: Genuine Style only men\'s sunglasses; Papersmiths never books; Bennimarceau no women\'s lines', async () => {
  const gs = await load('we-genuinestyle-uk'), ps = await load('we-papersmiths-uk'), bm = await load('we-bennimarceau-uk');
  assert.equal(gs.classify({ name: 'Ray-Ban RB2140 Wayfarer', feedCategory: "Sunglasses||Men's Designer Sunglasses" }).subcategory, 'Sunglasses');
  assert.ok(gs.classify({ name: 'Paul Smith PS25625 Norroy Glasses', feedCategory: "Shop Prescription Glasses Online||Men's Glasses" }).reject);
  assert.ok(ps.classify({ name: 'The School of Life Notebook', feedCategory: 'Adult Books' }).reject);
  assert.equal(ps.classify({ name: 'Kaweco Sport Fountain Pen', feedCategory: 'Office Supplies' }).subcategory, 'Stationery');
  assert.ok(bm.classify({ name: 'Nike Wmns Air Max 90', feedCategory: 'Trainers' }).reject);
  assert.equal(bm.classify({ name: 'Nike Zoom Vomero 5 SP', feedCategory: 'Trainers' }).subcategory, 'Trainers');
});
