// Wave I (Sun 6 Dec 2026, chat 3, lessons L248, L253, L272): Maqio UK on Kids' Gear World and Wilson on Sporty Gear World,
// approved UK shops still missing from the sites («Λείπουν 4-12»), feeds of 6 Dec 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { cleanProductName, classify } from '../../sites/sgw/category-rules.js';
import { planSgwImport } from '../../tools/sgw-import-plan.mjs';

const load = k => import(`../../tools/import-rules/${k}.mjs`);
const sgw = () => JSON.parse(readFileSync(new URL('../../sites/sgw/sources.json', import.meta.url), 'utf8')).sources;

test('L272 wave I: the list = the rules, UK shops on the legacy sites only', async () => {
  const lines = readFileSync(new URL('../../tools/massive/wave-i-1207.txt', import.meta.url), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  assert.equal(lines.length, 1);
  for (const l of lines) {
    const [key, site] = l.split(':');
    const m = await load(key);
    assert.equal(m.RULES.key, key);
    assert.deepEqual(m.RULES.sites, [site]);
    assert.equal(m.RULES.currency, 'GBP', key);
    assert.doesNotMatch(m.RULES.retailer, /['%&|^<>]/, `${key}: shop name safe for wrangler (L63)`);
  }
});

test('L248 wave I: Maqio places by its folder, then by the name; books, bundles and video games out', async () => {
  const m = await load('wi-maqio-uk');
  const at = (name, feedCategory = '') => { const r = m.classify({ name, feedCategory }); return r.reject ? `out: ${r.reject}` : `${r.siteCategory} > ${r.subcategory}${r.doubt ? ' (CHECK)' : ''}`; };
  assert.equal(at('44 Cats 6" Power Figure with Light & Sounds - Power Meatball', 'Action Figures'), 'Toys & Games > Action & Toy Figures');
  assert.equal(at('Barbie Pop Reveal Blue Doll Treat Series Surprise Toy', 'Dolls'), 'Toys & Games > Dolls');
  assert.equal(at('Disney Pixar Cars Deluxe Craig Faster 1:55 Scale Die-Cast Vehicle', 'Toy Cars'), 'Toys & Games > Toy Cars');
  assert.equal(at('LEGO City 60404 Burger Van Food Truck Toy Vehicle Building Toys'), 'Toys & Games > Construction Set Toys', 'LEGO before the vehicle');
  assert.equal(at('Matchbox 1:64 Diecast Model Car - 1968 Chevy C10'), 'Toys & Games > Toy Cars');
  assert.equal(at('Barbie Pyjama Party Playset'), 'Toys & Games > Dolls, Playsets & Toy Figures', 'a doll playset is not nightwear');
  assert.equal(at('Spider-Man Kids Pyjamas'), 'Clothing > Nightwear & Loungewear');
  assert.equal(at('10 Piece Soft Floor Number Tiles Mat', 'Toys & Games'), 'Toys & Games > Toys & Games (CHECK)');
  assert.match(at('Harry Potter Slytherin Magic Activity Book', 'Toys & Games'), /^out: a book/);
  assert.match(at('Peppa Pig Story Time', "Children's Books"), /^out: a book/);
  assert.match(at('Hot Wheels Monster Trucks 5-Pack', 'Bundle'), /^out: a mixed lot/);
  assert.match(at('Mario Kart 8 Deluxe Nintendo Switch'), /^out: a video game/);
  assert.match(at('Maqio Gift Card'), /^out: gift card/);
  // Dry run of 7 Dec 2026: adult costumes never on the sites; "DC Comics" and "Marvel Comics" are toy brands, not books;
  // furniture, storage and hair brushes under toy folders are not toys.
  assert.match(at('Harry Potter Hogwarts Reversible Robe Adults with Hoodie - Large'), /^out: adult costume/);
  assert.match(at("Rubie's Disney Frozen 2 Elsa Deluxe Dress Adults Costume - X-Small (UK Size 6)"), /^out: adult costume/);
  assert.equal(at("Rubie's Disney Princess Belle Child Costume (Height 116cm, Age 5-6)"), 'Clothing > Clothing');
  assert.equal(at('Monopoly Family Board Game for Kids and Adults'), 'Toys & Games > Board Games', 'a family game stays');
  assert.match(at("Rubie's Marvel Thor Deluxe Men's Costume - Standard"), /^out: adult costume/);
  assert.equal(at("Rubie's Marvel Hulk Child's Costume - Large"), 'Clothing > Clothing');
  assert.equal(at('Marvel Spider-Man Costume Set - 4-6 years'), 'Clothing > Clothing', '"Man" is not "men"');
  assert.equal(at('Dc Comics Justice League Stealth Shot Batman 30cm Action Figure', 'Action Figures'), 'Toys & Games > Action & Toy Figures');
  assert.equal(at('DC Comics 5427 Wonder Woman Cool Sounds Soft Toy', 'Soft Toys or Plush Toys'), 'Toys & Games > Stuffed Animals & Cuddly Toys');
  assert.match(at('LeapFrog Tag Book: Olivia', 'Books'), /^out: a book/);
  assert.equal(at('KidKraft Pocket Storage Bookshelf in Natural and White Colour', 'Roleplay'), 'Bedroom & Home > Bedroom & Home');
  assert.equal(at('Wet Brush Kids Hair Brush Detangler & Detachable Owl Unicorn', 'Makeup Brushes'), 'Accessories > Accessories');
});

test('L272 wave I: Wilson on SGW, one card per page, colour and size off the name, model numbers kept', () => {
  const src = sgw().filter(s => s.retailer === 'Wilson');
  assert.equal(src.length, 1);
  const w = src[0];
  assert.ok(w.approved && w.network === 'daisycon' && w.advertiserId === 23314 && w.currency === 'GBP');
  assert.equal(w.joinByPage, 'keep-name');
  assert.ok(w.sportShop && w.defaultSlug === 'sportswear-shoes-bags');
  assert.equal(w.deliversTo, undefined, 'UK feed: the default delivery (GB)');
  const card = n => { let x = cleanProductName(n); for (const r of w.nameDrop) x = x.replace(new RegExp(r, 'i'), '').trim(); return x; };
  assert.equal(card("Wilson Men's Rush Lite 5 Clay Tennis Shoe in White/Black/Infrared - Size 12.5"), "Wilson Men's Rush Lite 5 Clay Tennis Shoe");
  assert.equal(card("Wilson Women's Eastside Box Pleat Mini Skirt in Classic Navy - Size Large"), "Wilson Women's Eastside Box Pleat Mini Skirt");
  assert.equal(card("Wilson Women's Winning Tennis Dress in Storm - Size XS"), "Wilson Women's Winning Tennis Dress");
  assert.equal(card('Wilson Evo NXT Game Basketball - LBF in Orange - Size 6'), 'Wilson Evo NXT Game Basketball - LBF');
  assert.equal(card('Wilson Quarter-Length Sock in Sandrift/Wave - Size Small'), 'Wilson Quarter-Length Sock');
  assert.equal(card('Wilson Luxilon Natural Gut 120 Tennis String - Set'), 'Wilson Luxilon Natural Gut 120 Tennis String - Set');
  assert.equal(card('Wilson Pro Staff 97 v14 Tennis Racket'), 'Wilson Pro Staff 97 v14 Tennis Racket');
  // Dry run of 7 Dec 2026: the shop's folder names the sport first ("folderSlugs"), not "Athletics" (running).
  const at = (n, c = '') => classify(cleanProductName(n), c, c, w);
  assert.equal(at('Wilson Roland Garros Clay Court 3 Ball Can', 'Sporting Goods|Athletics|Tennis|Tennis Balls > Tennis Balls').slug, 'racket-sports');
  assert.equal(at('Wilson Evo NXT Game Ball Primera Feb Ecom', 'Sporting Goods|Athletics|Basketball|Basketballs > Basketballs').slug, 'football-team-sports');
  assert.equal(at('Wilson Helix Pro Knee Pads', 'Sporting Goods|Athletics|Volleyball|Volleyball Protective Gear|Volleyball Knee Pads > Volleyball Knee Pads').slug, 'football-team-sports');
  assert.equal(at("Wilson Men's DYNAPWR Max Driver", 'Sporting Goods|Outdoor Recreation|Golf|Golf Clubs > Golf Clubs').slug, 'golf-skate-more');
  assert.equal(at('Wilson Large Reaction Ball', 'Sporting Goods|Exercise & Fitness|Reaction Balls > Reaction Balls').slug, 'fitness-gym');
  assert.equal(at('Wilson Marker Cones', 'Sporting Goods|Athletics|General Purpose Athletic Equipment|Sports & Agility Cones > Sports & Agility Cones').slug, 'football-team-sports');
  assert.equal(at('Wilson NBA Brass Whistle With Lanyard', 'Sporting Goods|Athletics|Coaching & Officiating|Sport & Safety Whistles > Sport & Safety Whistles').slug, 'football-team-sports');
  assert.equal(at("Wilson Women's Eastside Box Pleat Mini Skirt").slug, 'sportswear-shoes-bags', 'no folder: the name, else sportswear');
  assert.equal(at('Wilson Rush Pro L Junior Tennis Shoe', 'Sporting Goods|Athletics|Tennis > Tennis').ok, false, 'the DENY rules still come first (junior)');
  assert.equal(classify('Wilson Roland Garros Clay Court 3 Ball Can', 'Sporting Goods|Athletics|Tennis|Tennis Balls > Tennis Balls', '', null).slug, 'running', 'other shops unchanged');
});

test('L272 wave I: "joinByPage": "keep-name" joins the sizes of a page and keeps "97" and "Large" in the name', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wilson-plan-'));
  const a = join(dir, 'GW_AWIN_BULK_ARCHIVE');
  mkdirSync(a);
  const head = 'aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_deep_link,merchant_image_url,merchant_category,search_price,currency,in_stock,brand_name\n';
  const link = n => `https://lt45.net/c/?si=23314&li=1&wi=1&ws=gw&dl=products%2F${n}`;
  const page = (p, v) => `https://www.wilson.com/en-gb/products/${p}?variant=${v}`;
  const cat = 'Sporting Goods|Athletics|Tennis > Tennis';
  writeFileSync(join(a, 'DAISYCON_23314.csv.gz'), gzipSync(head
    + `${link(1)},Wilson Pro Staff 97 in Black - Size 2,dc1,s1,${page('pro-staff-97', 1)},https://img.example/1.jpg,${cat},249.00,GBP,1,WILSON\n`
    + `${link(2)},Wilson Pro Staff 97 in Black - Size 3,dc2,s2,${page('pro-staff-97', 2)},https://img.example/1.jpg,${cat},239.00,GBP,1,WILSON\n`
    + `${link(3)},Wilson Super Tour Large Tennis Bag in Navy,dc3,s3,${page('super-tour-large-bag', 3)},https://img.example/3.jpg,${cat},120.00,GBP,1,WILSON\n`));
  const sf = join(dir, 'sources.json');
  const w = sgw().find(s => s.retailer === 'Wilson');
  writeFileSync(sf, JSON.stringify({ sources: [w] }));
  mkdirSync(join(dir, 'out'));
  const { stats, products } = await planSgwImport({ archive: a, sourcesFile: sf, outDir: join(dir, 'out'), now: new Date('2026-12-06T21:00:00Z') });
  assert.equal(stats.accepted, 2, 'two grip sizes of one racket page are one card; the bag is another');
  const names = products.map(p => p.product_name).sort();
  assert.deepEqual(names, ['Wilson Pro Staff 97', 'Wilson Super Tour Large Tennis Bag']);
  assert.equal(products.find(p => /Pro Staff/.test(p.product_name)).price, 239, 'the cheapest size');
});

test('L236 wave I: the Monday list = wave I first, then the 84 refresh pairs of 26 Nov without Bloomingdales (old catalogue); every pair has its rules', async () => {
  const pairs = f => readFileSync(new URL(`../../tools/massive/${f}`, import.meta.url), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  const monday = pairs('monday-1207.txt');
  assert.deepEqual(monday, [...pairs('wave-i-1207.txt'), ...pairs('refresh-nonawin-1126.txt').filter(l => !l.startsWith('bloomingdales-uk:'))]);
  assert.equal(monday.length, 81);
  assert.equal(new Set(monday).size, monday.length, 'no pair twice');
  for (const l of monday) {
    const [key, site] = l.split(':');
    const m = await load(key);
    assert.ok(m.RULES.sites.includes(site), `${key} lists ${site}`);
    assert.ok(['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw'].includes(site), `${l}: the six older sites only`);
  }
});
