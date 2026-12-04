// Wave H (chat 3, 3 Dec 2026, lessons L272): the UK shops of the approvals of 1-3 Dec 2026 on the older sites. UK shops need
// no delivery line (the sites' default is GB), so their import needs no ALL UPDATES first.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const load = k => import(`../../tools/import-rules/${k}.mjs`);

test('L272: Lights.co.uk: indoor lights on HGW, outdoor lights on GGW, parts and other folders out', async () => {
  const l = await load('wh-lights-co-uk');
  const at = (name, f = 'Lighting') => l.classify({ name, feedCategory: f });
  assert.deepEqual([at('Konstsmide Modena outdoor wall light, 2-bulb, white').site, at('Konstsmide Modena outdoor wall light, 2-bulb, white').subcategory], ['ggw', 'Wall lights']);
  assert.equal(at('Lindby solar path light Sola, steel').subcategory, 'Solar lights');
  assert.deepEqual([at('FEISS Pickering Lane pendant light, 3-bulb, brass').site, at('FEISS Pickering Lane pendant light, 3-bulb, brass').subcategory], ['hgw', 'Pendant Light']);
  // "8-bulb" counts the lights; IP44 alone is a bathroom light, not an outdoor one.
  assert.equal(at('Lucande Carlea hanging lamp 8-bulb black/nickel').subcategory, 'Pendant Light');
  assert.equal(at('Sylvania Start Surface Slim ceiling lamp, Ø 22 cm, IP54, dimmable.').site, 'hgw');
  assert.equal(at('SLV Horn recessed lamp, QPAR51, white, aluminium, Ø 10.5 cm').subcategory, 'Ceiling Light');
  assert.equal(at('OSRAM LED bulb E27 17W Classic A opal 2700K').subcategory, 'Light Bulb');
  assert.ok(at('GLOBAL Noa 3-circuit multi-adapter, capacity 10 kg, black').reject);
  assert.ok(at('Westinghouse Ceiling fan Flora Royale with light', 'Heating & Cooling').reject);
  assert.equal(l.RULES.maxPerSubcategory, 4000);
});

test('L272, L193: Didriksons UK: men to MGW, kids and youths to KGW, women out', async () => {
  const d = await load('wh-didriksons-uk');
  const m = d.classify({ name: "Ven Men's Hoodie Embroidery", feedCategory: 'Men > Tops > Hoodies & sweatshirts' });
  assert.deepEqual([m.site, m.siteCategory, m.subcategory, m.name], ['mgw', 'Clothing', 'Hoodies', 'Ven Hoodie Embroidery']);
  assert.equal(d.classify({ name: 'Sander Jacket', feedCategory: 'Men > Jackets > Waterproof jackets' }).subcategory, 'Jackets');
  const k = d.classify({ name: "Slush Kids' Boots", feedCategory: 'Kids > Accessories > Rubber boots' });
  assert.deepEqual([k.site, k.siteCategory, k.subcategory, k.name], ['kgw', 'Shoes', 'Winter Boots', 'Slush Boots']);
  assert.equal(d.classify({ name: "Plommon Kid's Cap", feedCategory: 'Kids > Accessories > Hats & caps' }).name, 'Plommon Cap');
  assert.match(d.classify({ name: 'Tuva Parka', feedCategory: 'Women > Jackets > Autumn jackets' }).reject, /women/);
  assert.match(d.classify({ name: 'Luna Parka', feedCategory: 'Archive Sale > Women' }).reject, /women/);
  assert.equal(d.classify({ name: "Grinda Men's Boots", feedCategory: 'Archive Sale > Men' }).site, 'mgw');
});

test('L272: Angel and Rocket: children only (adult sizes not read), the card name without shop and size', async () => {
  const a = await load('wh-angel-rocket-uk');
  const c = a.classify({ name: 'Girls White Piped Bow Dress | Angel & Rocket / 3 yrs', feedCategory: 'Dresses' });
  assert.deepEqual([c.site, c.siteCategory, c.subcategory, c.name], ['kgw', 'Clothing', 'Clothing', 'Girls White Piped Bow Dress']);
  assert.equal(a.classify({ name: 'Mary Jane Silver Shimer Bow Shoes | Kids Footwear by Angel & Rocket / 11 EU 29', feedCategory: 'Shoes' }).siteCategory, 'Shoes');
  assert.equal(a.classify({ name: 'Girls Pink Star Pyjama Set | Angel & Rocket / 5 yrs', feedCategory: 'Pyjama Sets' }).subcategory, 'Nightwear & Loungewear');
  const row = { product_name: 'Cream Family Fairisle Knit Jumper | Angel & Rocket / M', merchant_product_id: 'x1' };
  assert.equal(a.field('merchant_product_id', c2 => row[c2] || ''), '');
  const kid = { product_name: 'Cream Family Fairisle Knit Jumper | Angel & Rocket / 5-6 yrs', merchant_product_id: 'x2' };
  assert.equal(a.field('merchant_product_id', c2 => kid[c2] || ''), 'x2');
});

test('L272: MojoFun: figures and playsets on KGW Toys & Games', async () => {
  const m = await load('wh-mojofun-uk');
  assert.deepEqual([m.classify({ name: 'Bengal Tiger' }).site, m.classify({ name: 'Bengal Tiger' }).subcategory], ['kgw', 'Action & Toy Figures']);
  assert.equal(m.classify({ name: 'Western Ranch Cattle Pen Playset' }).subcategory, 'Dolls, Playsets & Toy Figures');
});

test('L272: Dream Home Store (Rakuten 54397): furniture on HGW by the name, radiator covers out', async () => {
  const d = await load('wh-dreamhome-uk');
  assert.equal(d.RULES.network, 'rakuten');
  const b = d.classify({ name: 'Sunrise Silver Crushed Velvet Ottoman Storage Bed', feedCategory: 'Beds & Bed Frames' });
  assert.deepEqual([b.site, b.siteCategory, b.subcategory], ['hgw', 'Furniture', 'Bed Frame']);
  assert.equal(d.classify({ name: 'Blythe 3 Drawer Chest - Small Chest of Drawers', feedCategory: 'Dressers' }).subcategory, 'Chest Of Drawers');
  assert.ok(d.classify({ name: 'Chelsea White Radiator Cover, Vertical Wooden Slats', feedCategory: 'Heating Radiator Accessories' }).reject);
});

test('L272: EMP UK: only "for Men" on MGW, the card name without sizes, colour and shop label', async () => {
  const e = await load('wh-emp-uk');
  const t = e.classify({ name: 'The Cure Hoodie - Desintegration - S to XXL - for Men - black - EMP Exclusive Merchandise!', feedCategory: 'Apparel & Accessories > Clothing > Shirts & Tops' });
  assert.deepEqual([t.site, t.subcategory, t.name], ['mgw', 'Hoodies', 'The Cure Hoodie - Desintegration']);
  assert.equal(e.classify({ name: 'Banned - Rockabilly Jeans - Rockabilly Slim - W30L32 to W38L34 - for Men - black', feedCategory: 'Apparel & Accessories > Clothing > Pants' }).subcategory, 'Jeans');
  assert.match(e.classify({ name: 'Rammstein Mini dress - S to 3XL - for Women - dark', feedCategory: 'Apparel & Accessories > Clothing > Dresses' }).reject, /women/);
  assert.ok(e.classify({ name: 'Iron Savior Reforged - MachineWorld CD multicolor', feedCategory: 'Media > Music & Sound Recordings' }).reject);
  assert.equal(e.RULES.maxPerSubcategory, 2500);
});

// Wave H part 4 (4 Dec 2026 evening, owner's request): the three women's UK shops with a fresh feed (group B of «Λείπουν 4-12»).
test('L272: Gini London, Kaiia, Goddiva: women\'s clothes on WGW, kids out, Goddiva names without the shop', async () => {
  const gini = await import('../../tools/import-rules/wh-gini-london-uk.mjs');
  const kaiia = await import('../../tools/import-rules/wh-kaiia-uk.mjs');
  const god = await import('../../tools/import-rules/wh-goddiva-uk.mjs');
  assert.equal(gini.classify({ name: 'Mulberry Satin Wide Leg Trousers' }).site, 'wgw');
  assert.equal(kaiia.classify({ name: 'Kaiia Logo Wide Leg Joggers Berry Brown & Pink', feedCategory: 'Joggers & Leggings' }).site, 'wgw');
  assert.match(kaiia.classify({ name: 'Kaiia Mini Logo Joggers', feedCategory: 'Kidswear' }).reject, /kids/);
  const d = god.classify({ name: 'Velvet Off Shoulder Pleated A Line Maxi Dress - Burgundy by Goddiva', feedCategory: 'Women > Dresses > Maxi' });
  assert.equal(d.subcategory, 'Dresses');
  assert.equal(god.displayName('Goddiva Velvet Off Shoulder Pleated A Line Maxi Dress - Burgundy'), 'Velvet Off Shoulder Pleated A Line Maxi Dress - Burgundy');
  assert.notEqual(god.classify({ name: 'High Neck Open Back Lace Up Scuba Corset Top - Black by Goddiva', feedCategory: 'Women > Shoes > Shoe' }).siteCategory, 'Shoes');
  // After the first import (owner's report of 4 Dec 2026 22:35): colours and cuts are not kids', singular names are read,
  // phone straps are not necklaces, and the shop's line name leaves the card name.
  assert.equal(kaiia.classify({ name: 'Kaiia Contrast Panel Baby Tee Brown & Red', feedCategory: 'Tops & Bralets' }).site, 'wgw');
  assert.equal(kaiia.classify({ name: 'Kaiia Chrome Logo Mini Shorts Lemon', feedCategory: 'Shorts' }).site, 'wgw');
  assert.equal(kaiia.classify({ name: 'Kaiia Logo Fluffy Knit Beanie Cream', feedCategory: 'Accessories' }).subcategory, 'Hats');
  assert.equal(kaiia.classify({ name: 'Kaiia Logo Fluffy Knit Mittens Black', feedCategory: 'Accessories' }).subcategory, 'Gloves');
  assert.match(kaiia.classify({ name: 'Kaiia Kids Slogan Oversized Hoodie Chalk', feedCategory: 'Kidswear' }).reject, /kids/);
  assert.equal(gini.classify({ name: 'Black Wide Leg Belted Tailoring Trouser' }).subcategory, 'Trousers');
  assert.equal(gini.classify({ name: 'Blue Pleat Wide Leg Jean' }).subcategory, 'Jeans');
  assert.equal(gini.classify({ name: 'Camel Tailored Button-Up Waistcoat' }).subcategory, 'Jackets & Coats');
  assert.match(god.classify({ name: 'Acrylic Chain Phone Strap - Brown Mix by Goddiva Accessories', feedCategory: 'Accessories' }).reject, /phone/);
  assert.equal(god.displayName('Straight Leg Denim Jeans - Blue by Goddiva denim'), 'Straight Leg Denim Jeans - Blue');
  assert.equal(god.classify({ name: 'Bootcut Scalloped Lace Trouser - Black by Goddiva', feedCategory: 'Clothing' }).subcategory, 'Trousers');
  for (const m of [gini, kaiia, god]) { assert.deepEqual(m.RULES.sites, ['wgw']); assert.equal(m.RULES.currency, 'GBP'); }
});
