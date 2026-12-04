// Women's lines of chat 4 (4 Dec 2026, lessons L193, L272): Goddiva, Gini London, Kaiia and the women's half of Didriksons
// UK on Women's Gear World. Names and folders from the feed sample of 4 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const load = k => import(`../../tools/import-rules/${k}.mjs`);
const place = r => (r.reject ? `reject: ${r.reject}` : `${r.siteCategory} / ${r.subcategory} / ${r.name}`);

test('L193: Goddiva: the name decides first (a halter-neck dress is a dress, a maxi skirt in "Dresses" a skirt), the brand leaves the name', async () => {
  const g = await load('ww-goddiva-uk');
  const at = (name, f) => place(g.classify({ name, feedCategory: f }));
  assert.equal(at('Halter Neck Puff Hem Mermaid Midaxi Dress - Red by Goddiva', 'Dresses'), 'Clothing / Dresses / Halter Neck Puff Hem Mermaid Midaxi Dress - Red');
  assert.equal(at('Floral Lace A-Line Maxi Skirt by Goddiva', 'Women > Dresses > Midi'), 'Clothing / Skirts / Floral Lace A-Line Maxi Skirt');
  assert.equal(at('Diamante Fishnet Cowl Back Maxi - Black by Goddiva', 'Dresses'), 'Clothing / Dresses / Diamante Fishnet Cowl Back Maxi - Black');
  assert.equal(at('Bardot Pleated Midi Dress - Emerald Green by Goddiva Plus', 'Dresses'), 'Clothing / Dresses / Bardot Pleated Midi Dress - Emerald Green');
  assert.equal(at('3D Textured Sleeve Scuba Corset Top - Black by Goddiva', 'Clothing'), 'Clothing / Tops & Blouses / 3D Textured Sleeve Scuba Corset Top - Black');
  assert.equal(at('Goddiva Pointed Toe Lace Bow  Stiletto Slingback Heels - Champagne', 'Women > Shoes > Shoe'), 'Shoes / Heels / Pointed Toe Lace Bow Stiletto Slingback Heels - Champagne');
  assert.equal(at('Goddiva Deep V Neck Sequin Embroidered Jumpsuit - Cerise', 'Women > Clothing > Jumpsuits'), 'Clothing / Clothing / Deep V Neck Sequin Embroidered Jumpsuit - Cerise');
  assert.equal(at('Goddiva denim Straight Leg Denim Jeans - Blue', 'Women > Clothing > Trousers'), 'Clothing / Jeans / Straight Leg Denim Jeans - Blue');
  assert.equal(at('Goddiva Chiffon Scarf - Emerald Green', 'Women > Accessories > Scarves & Shawls'), 'Bags & Accessories / Scarves / Chiffon Scarf - Emerald Green');
  assert.match(at('Acrylic Chain Phone Strap - Brown Mix by Goddiva Accessories', 'Accessories'), /^reject: phone strap/);
  assert.equal(g.displayBrand('Goddiva denim'), 'Goddiva');
  assert.equal(g.displayBrand('Goddiva Plus'), 'Goddiva Plus');
  assert.equal(g.RULES.maxPerSubcategory, 400);
});

test('L193: Goddiva: one card per page (both feeds join on it), and a size the shop marks out_of_stock is out of stock', async () => {
  const g = await load('ww-goddiva-uk');
  const row = { merchant_deep_link: 'https://goddiva.co.uk/products/front-knot-twist-midi-dress-magenta-by-goddiva', stock_status: 'out_of_stock', stock_quantity: '', in_stock: '1' };
  const column = c => row[c] ?? '';
  assert.equal(g.productKey(c => g.field(c, column)), 'products/front-knot-twist-midi-dress-magenta-by-goddiva');
  assert.equal(g.field('stock_quantity', column), '0');
  assert.equal(g.field('stock_quantity', c => ({ ...row, stock_status: 'in_stock', stock_quantity: '8' })[c] ?? ''), '8');
  assert.equal(g.field('in_stock', column), '1');
});

test('L193: Gini London: one Awin folder for everything, so only the name places a card; ?variant= is the same page', async () => {
  const g = await load('ww-gini-london-uk');
  const at = name => place(g.classify({ name, feedCategory: "Women's Dresses & Skirts" }));
  assert.equal(at('Mulberry Satin Wide Leg Trousers'), 'Clothing / Trousers / Mulberry Satin Wide Leg Trousers');
  assert.equal(at('Black Drawstring Turn Up Scuba Crepe Jogger'), 'Clothing / Trousers / Black Drawstring Turn Up Scuba Crepe Jogger');
  assert.equal(at('Sage Green Tall Mono Bow Corset Top Sage'), 'Clothing / Tops & Blouses / Sage Green Tall Mono Bow Corset Top Sage');
  assert.match(at('Mystery Bundle'), /^reject: no garment word/);
  const key = u => g.productKey(c => (c === 'merchant_deep_link' ? u : ''));
  assert.equal(key('https://ginilondon.com/products/mulberry-satin-wide-leg-trousers?variant=1'), key('https://ginilondon.com/products/mulberry-satin-wide-leg-trousers?variant=2'));
});

test('L193: Kaiia: the shop folder, never the Awin one; children and the paper bag out; hot pants are shorts', async () => {
  const k = await load('ww-kaiia-uk');
  const at = (name, f) => place(k.classify({ name, feedCategory: f }));
  assert.equal(at('Kaiia Logo Wide Leg Joggers Berry Brown & Pink', 'Joggers & Leggings'), 'Clothing / Trousers / Logo Wide Leg Joggers Berry Brown & Pink');
  assert.equal(at('Kaiia Slogan Oversized Hoodie Dark Grey', 'Sweatshirts & Hoodies'), 'Clothing / Hoodies / Slogan Oversized Hoodie Dark Grey');
  assert.equal(at('Kaiia V Neck Polka Dot Baby Tee Powder Blue & Cream', 'Tops & Bralets'), 'Clothing / T-Shirts / V Neck Polka Dot Baby Tee Powder Blue & Cream');
  assert.equal(at('Kaiia Side Stripe Hot Pants Green & Yellow', 'Shorts'), 'Clothing / Shorts / Side Stripe Hot Pants Green & Yellow');
  assert.equal(at('Kaiia Wool Effect Zip Through Bomber Jacket Brown Marl', 'Outerwear & Jackets'), 'Clothing / Jackets & Coats / Wool Effect Zip Through Bomber Jacket Brown Marl');
  assert.equal(at('Kaiia Polka Dot Baby Tee and Trouser Pyjama Set Baby Pink & Burgundy', 'Pyjamas'), 'Clothing / Nightwear / Polka Dot Baby Tee and Trouser Pyjama Set Baby Pink & Burgundy');
  assert.equal(at('Pack of Three Kaiia Contrast Stripe Socks Black, Blue & Green', 'Accessories'), 'Clothing / Socks / Pack of Three Kaiia Contrast Stripe Socks Black, Blue & Green');
  assert.match(at('Kaiia Kids Logo Cuffed Joggers Light Grey Marl & Navy', 'Kidswear'), /^reject: children/);
  assert.match(at('Kaiia Official Paper Bag', ''), /^reject: no shop folder/);
});

test("L193: Didriksons UK on WGW: only the women's half (men and children stay chat 3's)", async () => {
  const d = await load('ww-didriksons-women-uk');
  const at = (name, f) => place(d.classify({ name, feedCategory: f }));
  assert.equal(at('Tuva Parka', 'Women > Jackets > Autumn jackets'), 'Clothing / Jackets & Coats / Tuva Parka');
  assert.equal(at('Luna Parka', 'Archive Sale > Women'), 'Clothing / Jackets & Coats / Luna Parka');
  assert.equal(at("Bella Women's Boots", 'Women > Accessories > Rubber boots'), 'Shoes / Boots / Bella Boots');
  assert.match(at("Ven Men's Hoodie Embroidery", 'Men > Tops > Hoodies & sweatshirts'), /^reject: not women's/);
  assert.match(at("Slush Kids' Boots", 'Kids > Accessories > Rubber boots'), /^reject: not women's/);
  const men = await load('wh-didriksons-uk');
  assert.match(men.classify({ name: 'Tuva Parka', feedCategory: 'Women > Jackets > Autumn jackets' }).reject, /women/, 'never on two sites');
});

test('L193: the import list of the women\'s lines names only rules that exist, all on WGW', () => {
  const lines = readFileSync('tools/massive/womens-1204.txt', 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
  assert.equal(lines.length, 4);
  for (const l of lines) {
    const [rule, site] = l.split(':');
    assert.ok(existsSync(`tools/import-rules/${rule}.mjs`), rule);
    assert.equal(site, 'wgw');
  }
});
