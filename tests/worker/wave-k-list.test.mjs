// Wave K1 (chat 3, 15 Dec 2026, lessons L288): the owner's «massive import» of the shops still missing for the UK,
// Ireland, Belgium, the Netherlands, Germany, Austria and the US. The lines of sites/_shared/wave-k.js stay honest as for
// wave J (tests/worker/wave-j-list.test.mjs), no site passes its view-group limit (HGW and TGW none new), the new rules
// place their rows as their comments say, the very big shops stop at 50,000 (owner 15/12), and every pair of
// tools/massive/wave-k1-1215.txt names a rules file that lists that site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { FEED_LANGUAGES } from '../../src/lib/delivery.js';
import { WAVE_K } from '../../sites/_shared/wave-k.js';
import { LEGACY_NAME } from '../../sites/_shared/wave-a.js';
import { classify as sgwClassify } from '../../sites/sgw/category-rules.js';
import * as sneakin from '../../tools/import-rules/wk-sneakin-uk.mjs';
import * as ventis from '../../tools/import-rules/wk-ventis-nl.mjs';
import * as banani from '../../tools/import-rules/wk-brunobanani-de.mjs';
import * as lights from '../../tools/import-rules/wk-lights4living-uk.mjs';
import * as haworth from '../../tools/import-rules/wk-richardhaworth-uk.mjs';
import * as bail from '../../tools/import-rules/wk-bailandstone-uk.mjs';
import * as schrauben from '../../tools/import-rules/wk-onlineschrauben-de.mjs';
import * as goettgen from '../../tools/import-rules/wk-goettgen-de.mjs';
import * as salontopper from '../../tools/import-rules/wk-salontopper-nl.mjs';
import * as jessup from '../../tools/import-rules/wk-jessup-us.mjs';
import * as layla from '../../tools/import-rules/wk-layla-us.mjs';
import * as formadore from '../../tools/import-rules/wk-formadore-uk.mjs';
import * as bodyshop from '../../tools/import-rules/lw-11742.mjs';
import * as maje from '../../tools/import-rules/wk-maje-de.mjs';
import * as kidsworld from '../../tools/import-rules/wk-kidsworld-de.mjs';

const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(`sites/${s}/sources.json`, 'utf8')).sources;
const RULES_OF = { 'Ventis NL': ventis.RULES, 'bruno banani DE': banani.RULES, 'online-schrauben DE': schrauben.RULES, 'Goettgen DE': goettgen.RULES,
  'Salontopper NL': salontopper.RULES, 'Jessup Beauty US': jessup.RULES, 'Layla Sleep US': layla.RULES, 'Maje DE': maje.RULES,
  'Kids-World DE': kidsworld.RULES };
// The new-engine shops of wave K (K3: Laufbar DE on SGW) have no rules file: their shop is in the site's sources.json.
const NEW_ENGINE = ['agw', 'bgw', 'pgw', 'sgw', 'tgw', 'vgw', 'zgw'];
const CURRENCY_OF = { US: 'USD' };

test('L288: every wave K line has one rules file in euros, a legacy name, and the same countries and language in deliversTo', () => {
  assert.deepEqual(WAVE_K.map(l => `${l.site} ${l.retailer}`), ['wgw Ventis NL', 'mgw Ventis NL', 'wgw bruno banani DE', 'mgw bruno banani DE',
    'cgw online-schrauben DE', 'wgw Goettgen DE', 'wgw Salontopper NL', 'wgw Jessup Beauty US', 'hgw Layla Sleep US',
    'wgw Maje DE', 'kgw Kids-World DE', 'sgw Laufbar DE',
    'zgw Ultra Premium Direct NL', 'zgw Ultra Premium Direct BE', 'tgw tink AT', 'sgw Addmotor US']);
  for (const l of WAVE_K) {
    if (NEW_ENGINE.includes(l.site)) {
      const src = sources(l.site).find(x => x.retailer === l.retailer);
      assert.ok(src && src.approved, `${l.retailer}: an approved shop in sites/${l.site}/sources.json`);
      assert.equal(src.currency, CURRENCY_OF[l.countries.join(',')] || 'EUR', `${l.retailer}: euros, or dollars for the US`);
      assert.equal(src.language, l.language, `${l.retailer}: the line's language is the feed's`);
      assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries]);
      continue;
    }
    const R = RULES_OF[l.retailer];
    assert.ok(R, `${l.retailer}: a rules file`);
    assert.equal(R.retailer, l.retailer);
    assert.equal(R.currency, CURRENCY_OF[l.countries.join(',')] || 'EUR', `${l.retailer}: euros, or dollars for the US`);
    assert.ok(R.sites.includes(l.site), `${l.retailer}: its rules list ${l.site}`);
    assert.match(l.retailer, LEGACY_NAME);
    assert.ok(!['GB', 'WORLD'].some(c => l.countries.includes(c)), `${l.retailer}: never GB or WORLD`);
    if (l.language) assert.ok(l.countries.every(cc => FEED_LANGUAGES[l.language].includes(cc)), `${l.retailer}: ${l.language} spoken there`);
    assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries]);
    assert.equal((config[l.site].deliversTo.languages || {})[l.retailer], l.language);
  }
  // The UK shops of K1 have no line: the sites' default is GB.
  for (const s of ['wgw', 'mgw', 'kgw']) assert.equal(config[s].deliversTo.retailers['Sneakin UK'], undefined, `${s}: Sneakin UK has no line`);
  assert.equal((config.sgw.deliversTo.retailers || {})['Trek-Expert UK'], undefined, 'SGW: Trek-Expert UK has no line');
});

test('L280, L288, L341: with the wave K lines no site passes its view-group limit; HGW and TGW only in groups they have', () => {
  for (const s of SITES) assert.ok(countryGroups(config[s]).list.length <= viewGroupLimit(s), `${s}: view groups`);
  // K2 (18 Dec 2026): Layla Sleep US goes to HGW's US group, which is already there (HOROW US, wave C): no new country.
  // K4 (19 Dec 2026, L341): tink AT goes to TGW's AT group, which is already there (13/13): no new country.
  for (const l of WAVE_K.filter(e => e.site === 'tgw')) assert.deepEqual(l.countries, ['AT'], `${l.retailer}: TGW only in its existing AT group`);
  for (const l of WAVE_K.filter(e => e.site === 'hgw')) assert.deepEqual(l.countries, ['US'], `${l.retailer}: HGW only in its existing US group`);
});

test('L288: Sneakin UK: «Lifestyle» only, the folder gender picks WGW or MGW, Junior and Baby go to KGW', () => {
  const c = (name, feedCategory) => sneakin.classify({ name, feedCategory });
  assert.deepEqual(sneakin.folderOf('Lifestyle > Sneakers > Adulte > Femme'), { universe: 'Lifestyle', kind: 'Sneakers', age: 'Adulte', gender: 'Femme' });
  assert.equal(c("Women's dress b.young Byxmaze", 'Lifestyle > Robe > Adulte > Femme').site, 'wgw');
  assert.equal(c('T-shirt Urban Classic basic tall', 'Lifestyle > T-shirt > Adulte > Homme').site, 'mgw');
  assert.equal(c('Trainers adidas Originals Samba', 'Lifestyle > Sneakers > Adulte > Mixte').site, 'mgw');
  assert.equal(c('Bra Triumph Amourette', 'Lifestyle > Soutien-gorge > Adulte > Mixte').site, 'wgw');
  const kid = c('Children\'s trainers Nike Court Borough', 'Lifestyle > Sneakers > Junior > Mixte');
  assert.equal(kid.site, 'kgw'); assert.equal(kid.siteCategory, 'Shoes');
  assert.ok(c('Jersey PSG home 2025', 'Lifestyle > Boutique du supporter > Adulte > Homme').reject, 'supporter shirts stay out (L257)');
  assert.ok(c('Hunting jacket Percussion', 'Chasse > Veste > Adulte > Homme').reject, 'not the fashion universe');
  assert.ok(c('Glasses frames Ray-Ban RX5154', 'Lifestyle > Lunettes de vue > Adulte > Mixte').reject, 'prescription frames stay out');
  assert.equal(sneakin.RULES.maxPerSubcategory, 2500, 'about 90,200 of 204,315 products (dry run of 15 Dec 2026, the overnight import)');
});

test('L288: Ventis NL: only the folders that say for whom; the name decides the kind first', () => {
  const c = (name, feedCategory) => ventis.classify({ name, feedCategory });
  const t = c('Vilde T-shirt', "Women's Tops");
  assert.equal(t.site, 'wgw'); assert.equal(t.subcategory, 'T-Shirts');
  assert.equal(c('Gessato Navy Blazer', "Men's Outerwear").site, 'mgw');
  assert.ok(c('lx Authentic 44 Bead Champ', 'Shoes').reject, '«Shoes» does not say for whom');
  assert.equal(ventis.displayName('Miles Sweatshirt Letterman - Fig'), 'Miles Sweatshirt Letterman');
  assert.ok(ventis.RULES.shop.test('https://www.ventis.com/en/item/1'), 'the shop\'s own pages are on ventis.com');
  assert.deepEqual(ventis.feedFiles('A').map(f => f.replace(/\\/g, '/')), ['A/AWIN_80046_93349.csv.gz'], 'only the English feed 93349 (L267)');
});

test('L288: bruno banani DE: «Damen» -> WGW, «Herren» -> MGW; underwear, swimwear and nightwear', () => {
  const c = (name, feedCategory) => banani.classify({ name, feedCategory });
  assert.deepEqual(c('Light Padded Bra Berenice', 'Damen > Unterwäsche > BHs'), { site: 'wgw', siteCategory: 'Clothing', subcategory: 'Underwear', name: 'Light Padded Bra Berenice' });
  assert.equal(c('Short Infinity', 'Herren  > Unterwäsche > Shorts').site, 'mgw');
  assert.equal(c('Swim Short Wave', 'Herren  > Bademode > Badeshorts').subcategory, 'Shorts');
  assert.equal(c('Bikini Top Coast', 'Damen > Bademode > Bikinis').subcategory, 'Clothing');
  assert.ok(c('Gutschein 50 Euro', 'Damen > Gutscheine').reject);
});

test('L288: Trek-Expert UK on SGW: the universe picks the sport; workwear, fishing and hunting stay out; at most 50,000', () => {
  const s = sources('sgw').find(x => x.retailer === 'Trek-Expert UK' && x.approved);
  assert.ok(s, 'one approved source');
  assert.equal(s.currency, 'GBP'); assert.equal(s.maxProducts, 50000);
  assert.equal(sources('sgw').filter(x => x.advertiserId === 85619).length, 1);
  const slug = (n, cat) => sgwClassify(n, cat, '', s);
  assert.deepEqual(slug("Women's waterproof jacket Helly Hansen aden", 'Outdoor > Veste imperméable > Adulte > Femme'), { ok: true, slug: 'hiking-climbing-winter' });
  assert.deepEqual(slug('Running shoes ASICS Gel-Nimbus 26', 'Running > Chaussures de running > Adulte > Homme'), { ok: true, slug: 'running' });
  assert.deepEqual(slug('Swimming goggles Speedo Futura Biofuse', 'Natation > Lunettes de natation > Adulte > Mixte'), { ok: true, slug: 'water-sports' });
  // A fashion swimsuit still goes to MGW / WGW (the DENY rules come before the folder).
  assert.equal(slug('Swimsuit Speedo Endurance', 'Natation > Maillot de bain 1 pièce > Adulte > Femme').ok, false);
  for (const f of ['Workwear', 'Chasse', 'Pêche du carnassier', 'Airsoft']) assert.ok(s.denyPaths.includes(f), `${f} stays out`);
  // ATP Autoteile DE (wave J3): at most 100,000 for the overnight import (owner 15/12; it had 15,000, then 50,000).
  const atp = sources('agw').find(x => x.retailer === 'ATP Autoteile DE');
  assert.equal(atp.maxProducts, 100000);
  // The 13 Tradeinn shops (Daisycon, pounds, the UK only): at most 50,000 each (they had 6,000, TechInn 12,000).
  const inns = { bgw: [20600], sgw: [20601, 20603, 20606, 20607, 20608, 20614, 20615, 20617, 20618, 20619, 20620], tgw: [20616] };
  for (const [site, ids] of Object.entries(inns)) for (const id of ids) assert.equal(sources(site).find(x => x.advertiserId === id && x.network === 'daisycon').maxProducts, 50000, `${site} ${id}`);
});

test('L288: every pair of tools/massive/wave-k1-1215.txt names a rules file that lists that site', async () => {
  const pairs = readFileSync('tools/massive/wave-k1-1215.txt', 'utf8').split(/\r?\n/).map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  assert.equal(pairs.length, 21, 'J2 (6), earlier rules (5), K1 (10)');
  assert.equal(new Set(pairs).size, pairs.length, 'no pair twice');
  for (const p of pairs) {
    const [key, site] = p.split(':');
    assert.ok(existsSync(`tools/import-rules/${key}.mjs`), `${key}: rules file`);
    const { RULES } = await import(`../../tools/import-rules/${key}.mjs`);
    assert.ok(RULES.sites.includes(site), `${p}: the rules list ${site}`);
  }
});

test('L288: the small UK shops of K1: lights, linen and jewellery, each where its name says', () => {
  assert.equal(lights.classify({ name: 'Endon BOYER-5AB 5 Light Antique Brass Semi Flush Ceiling Light' }).site, 'hgw');
  assert.ok(lights.classify({ name: 'Varilight 2 Gang Brushed Steel Rocker Switch' }).reject, 'a switch is not a light');
  const runner = haworth.classify({ name: 'Linen Bed Runner', feedCategory: 'Soft Furnishings > Bed Runners' });
  assert.equal(runner.siteCategory, 'Home Decor'); assert.equal(runner.subcategory, 'Throw');
  assert.deepEqual(bail.classify({ name: 'Diamond Stud Earrings in 18ct White Gold' }), { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: 'Earrings', name: 'Diamond Stud Earrings in 18ct White Gold' });
  assert.ok(bail.classify({ name: 'Jewellery Gift Box' }).reject, 'only rings, earrings, necklaces and bracelets');
  for (const R of [lights.RULES, haworth.RULES, bail.RULES]) { assert.equal(R.currency, 'GBP'); assert.match(R.retailer, LEGACY_NAME); }
});

test('L288 wave K2: online-schrauben DE: the shop\'s folders give five new fastener groups of Site Equipment', () => {
  const c = (name, feedCategory) => schrauben.classify({ name, feedCategory });
  assert.deepEqual(c('Zylinderkopfschraube DIN 6912 8.8 verzinkt M24x70', 'Schrauben > Innensechskantschrauben > ISO 4762 / DIN 912'),
    { site: 'cgw', siteCategory: 'Site Equipment', subcategory: 'Screws & Bolts', name: 'Zylinderkopfschraube DIN 6912 8.8 verzinkt M24x70' });
  assert.equal(c('Sechskantmutter DIN 934 M6', 'Muttern > Sechskantmuttern > DIN 934').subcategory, 'Nuts & Washers');
  assert.equal(c('Sicherungsring DIN 471 ST A 27 x 1,2 - 10 Stück', 'Sicherungselemente > DIN 471 - Form A').subcategory, 'Nuts & Washers');
  assert.equal(c('Spannstift ISO 8752 20x65 Stahl', 'Stifte ohne Gewinde > ISO 8752 > Federstahl').subcategory, 'Pins & Rivets');
  assert.equal(c('Fischer P 9 K Balkonbekleidungsbefestiger', 'Fischer - Dübeltechnik > Allgemeine Befestigung').subcategory, 'Wall Plugs & Anchors');
  assert.equal(c('Sortiment DIN 471 A2 300 tlg.', 'Sortimentskästen').subcategory, 'Fixing Assortments');
  assert.ok(c('Werkzeugkoffer', 'Werkzeug > Koffer').reject, 'not in a fastener folder');
  assert.equal(schrauben.RULES.maxPerSubcategory, 30000, 'under 50,000 cards (owner 15/12)');
});

test('L288 wave K2: Goettgen DE: women\'s rings, necklaces, earrings and bracelets; men\'s, children\'s and parts stay out', () => {
  const c = name => goettgen.classify({ name, feedCategory: '' });
  assert.equal(c('Damen Ring 925 Sterling Silber rotgold vergoldet 1 Perlmutt-Einlage-54').subcategory, 'Rings');
  assert.equal(c('Ohrstecker 925 Silber Trachtenschmuck Zirkonia anthrazit').subcategory, 'Earrings');
  assert.equal(c('Creolen 925 Sterling Silber mattiert mit Glitzereffekt Ohrringe Silbercreolen').subcategory, 'Earrings');
  assert.equal(c('Panzerkette 925 Sterling Silber rotgold vergoldet 1 3 mm 50 cm Kette Halskette').subcategory, 'Necklaces');
  assert.equal(c('Anhänger 925 Silber Edelweiß').subcategory, 'Necklaces');
  assert.ok(c('Herren Ring 925 Silber Onyx').reject, "men's ring");
  assert.ok(c('Kinder Ohrstecker 925 Silber Herz').reject, "children's");
  assert.ok(c('Kettenschließe Magnet-Schließe 925 Sterling Silber Kettenverschluss').reject, 'a clasp');
});

test('L288 wave K2: Salontopper NL: the Dutch folders place the beauty rows; shaving, candles and furniture stay out', () => {
  const P = 'Gezondheid en persoonlijke verzorging|Persoonlijke verzorging|';
  const c = (name, f) => salontopper.classify({ name, feedCategory: f });
  assert.equal(c('CND Shellac 7.3 mL Midnight Flight', `${P}Cosmetica|Nagelverzorging > Nagelverzorging`).subcategory, 'Nails');
  assert.equal(c('Wella Koleston Perfect 60ml', `${P}Haarverzorging|Haarkleurmiddelen > Haarkleurmiddelen`).subcategory, 'Hair care');
  assert.equal(c('ETI Maestro Digital 2000 Zwart', `${P}Haarverzorging|Haarstylingsapparaten > Haarstylingsapparaten`).subcategory, 'Hair tools');
  assert.equal(c('Skeyndor Power Retinol Emulsion 50ml', `${P}Cosmetica|Huidverzorging > Huidverzorging`).subcategory, 'Skincare');
  assert.equal(c('Artdeco Eyeshadow 22', 'Oogschaduw|Artdeco > Artdeco').subcategory, 'Make-up');
  assert.ok(c('Wahl Magic Clip Cordless', `${P}Scheren en gezichtsbeharing|Tondeuses en trimmers > Tondeuses en trimmers`).reject, 'clippers');
  assert.ok(c('Geurkaars Vanille', 'Interieurparfums|Kaarsen > Kaarsen').reject, 'candles');
  assert.equal(salontopper.RULES.network, 'daisycon');
});

test('L288 wave K2: Jessup Beauty US, Layla Sleep US, Formadore UK and The Body Shop GR (open again)', () => {
  assert.equal(jessup.classify({ name: 'Galaxy 18PCS EYE MAKEUP BRUSH SET T492' }).subcategory, 'Beauty tools');
  assert.equal(layla.classify({ name: 'Layla Twin Size - Cooling Sleep - Copper Infused w/ Flippable Firmness' }).subcategory, 'Mattress');
  assert.equal(layla.classify({ name: 'Layla Adjustable Base Plus - King Size - Remote Controlled, Motorized' }).subcategory, 'Bed Frame');
  assert.equal(layla.RULES.currency, 'USD');
  assert.equal(formadore.classify({ name: 'Flow Mug 340 ml', feedCategory: 'Porcelain Mugs' }).site, 'hgw');
  assert.ok(formadore.classify({ name: 'Moomin Notebook A5', feedCategory: 'Notebooks' }).reject, 'stationery stays out');
  assert.equal(formadore.RULES.currency, 'GBP');
  assert.equal(bodyshop.CLOSED, undefined);
  assert.equal(bodyshop.RULES.retailer, 'The Body Shop GR');
});

test('L337 Formadore UK: the shop\'s own folder places each row (19 Dec 2026, after the K2 import)', () => {
  const c = (name, feedCategory) => formadore.classify({ name, feedCategory });
  const at = r => (r.reject ? `OUT: ${r.reject}` : `${r.siteCategory} / ${r.subcategory}`);
  // The misplacements found in the D1 of HGW on 19 Dec 2026, 07:00.
  assert.equal(at(c('Allegra Table Spoon, navy blue', 'Serving Spoons')), 'Kitchen & Dining / Cutlery');
  assert.equal(at(c('La Nouvelle Forks black, 6 pcs.', 'Table Forks')), 'Kitchen & Dining / Cutlery');
  assert.equal(at(c('Montauk Table knife', 'Table Knives')), 'Kitchen & Dining / Cutlery');
  assert.ok(c('Hoptimist Shopping tote blue', 'Shopping Bags, Baskets & Trolleys').reject, 'a shopping bag is not a drinks trolley');
  assert.ok(c('Citycruiser Shopping cart black', 'Shopping Bags, Baskets & Trolleys').reject);
  assert.ok(c('Earnest Table mounting kit 205 cm', 'Muuto - Spare Parts').reject, 'spare parts stay out');
  assert.ok(c('Jolly Trolley Assembly Screws, 16-piece set', 'Spare Parts & Service').reject);
  assert.equal(at(c('Hayka Bedding 160 x 200 cm moss double', 'Bedding')), 'Bedding & Bath / Bed Linen');
  assert.equal(at(c('Teddy Bear Bed Linen 135 x 200 cm, natural, with pillowcase 40 x 80 cm', 'Bedding')), 'Bedding & Bath / Bed Linen');
  assert.equal(at(c('NewWave Snack bowl 12 cm', 'Snack Bowls')), 'Kitchen & Dining / Tableware');
  assert.equal(at(c("Toy's Delight Mug 340 ml christmas tree", 'Porcelain Mugs')), 'Kitchen & Dining / Drinkware');
  assert.equal(at(c('Classic Oven pan 34 x 22 cm', 'Roasting Pans & Dishes')), 'Kitchen & Dining / Cookware');
  assert.equal(at(c('Lekue Air Fryer Mold 20 cm', 'Muffin & Cake Molds')), 'Kitchen & Dining / Cookware');
  assert.equal(at(c('Birillo Soap dish white', 'Soap Dishes')), 'Bedding & Bath / Bathroom Accessories');
  assert.equal(at(c('Bon Toothbrush tumbler', 'Toothbrush Holders & Tumblers')), 'Bedding & Bath / Bathroom Accessories');
  assert.equal(at(c('Noblesse Bathrobe L white', 'Bathrobes')), 'Bedding & Bath / Bathrobe');
  assert.equal(at(c('Espro P3 Piston coffee brewer 530 ml', 'Coffee Makers')), 'Home Appliances / Coffee Machine');
  assert.equal(at(c('Bit Cone Miniature Decorative figurine stool-table yellow', 'Figurines, Sculptures & Small Decorations')), 'Home Decor / Ornament');
  // Kept out by their folder.
  for (const [name, folder] of [['Hay Dog toy violet', 'Pet Toys'], ['Moleskine Lined notebook L red', 'Notebooks'], ['Everyday Mini Tote Bag, blue', 'Shopping Bags, Baskets & Trolleys'],
    ['Done by deer Croco Soft toy 100 cm crocodile', 'Baby Comforters & Plush Toys'], ['Sunbun Garden Lounger Cover, black', 'Fatboy - Spare Parts'], ['Diva tea 20 pcs', 'Teas']]) {
    assert.ok(c(name, folder).reject, `${name} (${folder})`);
  }
  // A folder that is not in the list: the name decides, and stationery or toys stay out.
  assert.ok(c('Moomin Notebook A5', 'Some New Folder').reject);
  assert.equal(c('Flow Mug 340 ml', 'Some New Folder').site, 'hgw');
  assert.ok(formadore.FOLDER_COUNT >= 530, 'the folders of the feed of 18 Dec 2026');
});

test('L288 wave K2: every pair of tools/massive/wave-k2-1219.txt names a rules file that lists its site', async () => {
  const pairs = readFileSync('tools/massive/wave-k2-1219.txt', 'utf8').split(/\r?\n/).map(x => x.replace(/#.*$/, '').trim()).filter(Boolean);
  assert.ok(pairs.length >= 7);
  for (const p of pairs) {
    const [key, site] = p.split(':');
    assert.match(p, /^[a-z0-9-]{2,40}:(cgw|mgw|wgw|kgw|hgw|ggw)$/);
    assert.ok(existsSync(`tools/import-rules/${key}.mjs`), key);
    const m = await import(`../../tools/import-rules/${key}.mjs`);
    assert.ok(m.RULES.sites.includes(site), `${key} lists ${site}`);
  }
});

test('L288 wave K3: every pair of tools/massive/wave-k3-1220.txt names a rules file that lists its site', async () => {
  const pairs = readFileSync('tools/massive/wave-k3-1220.txt', 'utf8').split(/\r?\n/).map(x => x.replace(/#.*$/, '').trim()).filter(Boolean);
  assert.deepEqual(pairs, ['wk-maje-de:wgw', 'wk-kidsworld-de:kgw']);
  for (const p of pairs) {
    const [key, site] = p.split(':');
    const m = await import(`../../tools/import-rules/${key}.mjs`);
    assert.ok(m.RULES.sites.includes(site), `${key} lists ${site}`);
  }
});

test('L288 wave K3: Maje DE places by folder, one card per model and colour, without size and brand on the card', () => {
  const at = (name, feedCategory) => { const r = maje.classify({ name, feedCategory }); return r.reject ? `OUT ${r.reject}` : `${r.siteCategory} / ${r.subcategory} / ${r.name}`; };
  assert.equal(at('Kurzärmelige Tweedjacke - Ecru - Größe 38 - Maje', 'Clothing|Outerwear|Coats & Jackets'), 'Clothing / Jackets & Coats / Kurzärmelige Tweedjacke - Ecru');
  assert.equal(at('Denim-jeans Mit Taschen - Dunkelblau - Größe 32 - Maje', ''), 'Clothing / Jeans / Denim-jeans Mit Taschen - Dunkelblau');
  assert.equal(at('Lackleder-slingbacks Mit Schleife - Schwarz - Größe 38 - Maje', 'Shoes'), 'Shoes / Heels / Lackleder-slingbacks Mit Schleife - Schwarz');
  assert.equal(at('Ohrringe In Wasserfall-optik - Golden - Maje', 'Jewelry|Earrings'), "Women's Jewellery / Earrings / Ohrringe In Wasserfall-optik - Golden");
  assert.match(at('Gestreifte Seidenkrawatte - Blau - Maje', 'Clothing Accessories|Neckties'), /^OUT /);
  const get = row => k => row[k] || '';
  const a = maje.productKey(get({ merchant_deep_link: 'https://de.maje.com/de/p/strickhose/3661601987427.html', product_name: 'Strickhose - Grau - Größe 38 - Maje' }));
  const b = maje.productKey(get({ merchant_deep_link: 'https://de.maje.com/de/p/strickhose/3661601987434.html', product_name: 'Strickhose - Grau - Größe 34 - Maje' }));
  const c = maje.productKey(get({ merchant_deep_link: 'https://de.maje.com/de/p/strickhose/3661601987441.html', product_name: 'Strickhose - Schwarz - Größe 34 - Maje' }));
  assert.equal(a, b, 'two sizes, one card');
  assert.notEqual(a, c, 'two colours, two cards');
});

test('L288 wave K3: Kids-World DE places by folder, shoes and socks by the type word, one card per model and colour', () => {
  const at = (name, feedCategory) => { const r = kidsworld.classify({ name, feedCategory }); return r.reject ? 'OUT' : `${r.siteCategory} / ${r.subcategory} / ${r.name}`; };
  assert.equal(at('Bisgaard Winterstiefel - Pixie - Dark Brown - Bisgaard - 33 - Winterstiefel', 'Bekleidung & Accessoires|Schuhe > Schuhe'),
    'Shoes / Winter Boots / Bisgaard Winterstiefel - Pixie - Dark Brown');
  assert.equal(at('Wheat Hausschuhe - gesteppt - Sasha Thermo - Warm Rose - Wheat - 19 - Hausschuhe', 'Bekleidung & Accessoires|Schuhe > Schuhe').split(' / ')[1], 'Slippers');
  assert.equal(at('adidas Original Socken - 2er-Pack - Anti-Rutsch - White/Blue/Tea - adidas Originals - 28/30 - Socken',
    'Bekleidung & Accessoires|Bekleidung|Unterwäsche & Socken > Unterwäsche & Socken').split(' / ')[1], 'Socks');
  assert.equal(at('Name It Schlafanzug - 2-teilig - NkmRobbiq - Navy Blazer/Island  - Name It - 6 Jahre (116) - Schlafanzug 2-teilig',
    'Bekleidung & Accessoires|Bekleidung|Nachtwäsche & Loungewear|Schlafanzüge > Schlafanzüge').split(' / ')[1], 'Nightwear & Loungewear');
  assert.equal(at('Eeboo Puzzlespiel - 64 Teile - 38x38 cm - Skateboarders - Eeboo - One Size - Puzzles', 'Spielzeuge & Spiele|Puzzles & Geduldspiele|Puzzles > Puzzles').split(' / ')[1], 'Jigsaw Puzzles');
  assert.equal(at('BIBS Colour Geschenkset - Schnuller/Schnullerketten - Gr. 2 - BIBS - One Size - Schnuller', 'Baby & Kleinkind|Baby Gesundheitsbedarf|Schnuller & Beißringe > Schnuller & Beißringe').split(' / ')[1], 'Dummies & Teethers');
  assert.equal(at('Straarup & Co Buch - Lernen & Lesen - Lesetraining 1 - Dänisch - Straarup & Co - One Size - Bücher', 'Medien|Bücher > Bücher'), 'OUT');
  assert.equal(at('SACKit Lautsprecher - Move 50 - Vorderseite - SACKit - One Size - Lautsprecher', 'Elektronik|Audio|Audiokomponenten|Lautsprecher > Lautsprecher'), 'OUT');
  const key = id => kidsworld.productKey(k => (k === 'merchant_product_id' ? id : ''));
  assert.equal(key('426252-6516063'), key('426252-6516070'), 'two sizes of one model and colour, one card');
  assert.notEqual(key('426252-6516063'), key('426253-6516063'));
});

test('L288 wave K3: Laufbar DE is an approved running shop of SGW, German, euros, Germany only', () => {
  const src = sources('sgw').find(x => x.advertiserId === 13795);
  assert.ok(src && src.approved && src.sportShop);
  assert.deepEqual([src.retailer, src.currency, src.language, src.defaultSlug], ['Laufbar DE', 'EUR', 'de', 'running']);
  assert.deepEqual(config.sgw.deliversTo.retailers['Laufbar DE'], ['DE']);
});
