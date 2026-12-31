// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026, chat 3, lessons L267): the we- rules of wave G place each
// shop where it belongs and keep out what the owner's rules and chat 4 keep out (the women's lines wait, L193).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const load = k => import(`../../tools/import-rules/${k}.mjs`);

test('L267: Vevor FR: tools on CGW, garden on GGW, home on HGW; sports, pets, car accessories, parts and brewing out', async () => {
  const v = await load('we-vevor-fr');
  const c = v.classify({ name: 'VEVOR Cric Rouleur Hydraulique 3 t, Levage 85-495 mm', feedCategory: 'Auto et moto > Équipement de Magasin > Crics de Voiture' });
  assert.deepEqual([c.site, c.siteCategory, c.subcategory, c.name], ['cgw', 'Hand Tools', 'Vehicle Servicing', 'VEVOR Cric Rouleur Hydraulique 3 t']);
  assert.deepEqual(v.classify({ name: 'VEVOR Tronçonneuse thermique 62 cm3', feedCategory: 'Extérieur > Équipement motorisé extérieur > Tronçonneuses' }).subcategory, 'Chainsaws & Accessories');
  assert.equal(v.classify({ name: 'VEVOR Robinet Cascade Lavabo', feedCategory: 'Bain > Robinetterie de Salle de Bain > Robinetterie de Lavabo de Salle de Bain' }).site, 'hgw');
  for (const f of ['Sports et Plein Air > Matériel de Camping > Tentes', 'Extérieur > Fournitures pour Animaux de Compagnie et Faune Sauvage > Fournitures pour Chiens',
    'Auto et moto > Porteurs de Cargaison > Barres de Toit', 'Extérieur > Cuisine en Plein Air > Pièces de Rechange pour Gril', 'Cuisine > Vaisselle et Bar > Équipement de Brassage',
    'Santé et Bien-être > Aides à la Mobilité > Fauteuils Roulants', 'Cuisine > Éviers de Cuisine > Éviers commerciaux']) {
    assert.ok(v.classify({ name: 'VEVOR Produit', feedCategory: f }).reject, f);
  }
  assert.equal(v.RULES.currency, 'EUR');
  assert.deepEqual(v.RULES.sites, ['cgw', 'ggw', 'hgw']);
});

test('L267, L193: Spartoo: men to MGW, boys and girls to KGW, women out; one card per page and audience; brand first', async () => {
  const be = await load('we-spartoo-be'), nl = await load('we-spartoo-nl');
  const m = be.classify({ name: 'Hoge Sneakers Converse  CHUCK TAYLOR ALL STAR CORE HI', brand: 'Converse', feedCategory: 'Schoenen > Sneakers > Heren sneakers',
    url: 'https://www.spartoo.be/Converse-CHUCK-TAYLOR-ALL-STAR-CORE-HI-x95.php?sx=H' });
  assert.deepEqual([m.site, m.siteCategory, m.subcategory, m.name], ['mgw', 'Shoes', 'Trainers', 'Converse Hoge Sneakers CHUCK TAYLOR ALL STAR CORE HI']);
  const k = nl.classify({ name: 'BEPPI  Laarzen 2193450-BLACK', brand: 'BEPPI', feedCategory: '', info: { path: 'Schoenen > Laarzen > meisjes laarzen' },
    url: 'https://www.spartoo.nl/BEPPI-2193450-BLACK-x28307513.php?sx=G' });
  assert.deepEqual([k.site, k.siteCategory, k.subcategory], ['kgw', 'Shoes', 'Winter Boots']);
  assert.match(be.classify({ name: 'Pumps X', brand: 'X', feedCategory: 'Schoenen > Pumps > dames pumps', url: 'https://www.spartoo.be/X-x1.php?sx=F' }).reject, /women/);
  assert.ok(nl.classify({ name: 'Kussenhoes X', brand: 'X', info: { path: 'Wonen > Kussenshoezen' }, url: 'https://www.spartoo.nl/X-x2.php?sx=H' }).reject);
  const key = link => be.productKey(c => (c === 'merchant_deep_link' ? link : ''));
  assert.equal(key('https://www.spartoo.be/Converse-x95.php?sx=H'), 'x95-H');
  assert.equal(key('https://www.spartoo.be/Converse-x95.php?sx=B'), key('https://www.spartoo.be/Converse-x95.php?sx=G'));
  assert.notEqual(key('https://www.spartoo.be/Converse-x95.php?sx=H'), key('https://www.spartoo.be/Converse-x95.php?sx=F'));
  assert.equal(be.RULES.keepQuery, true);
  // L238, L267: the fresh full Dutch catalogue 20059 (31087 was not refreshed by Awin since 16 Oct 2026; 115334 is only a
  // fifth of the pages). L402 (31 Dec 2026): 20059 shrank to 183,573 rows; feed 120306 has the same pages, one row each.
  assert.match(be.feedFiles('/x')[0], /AWIN_8299_120306\.csv\.gz$/);
  const fp = be.classify({ name: 'Dames T-shirt X', brand: 'X', feedCategory: 'Schoenen > Sneakers > Heren sneakers', url: 'https://www.spartoo.be/X-x9.php?sx=H' });
  assert.deepEqual([fp.site, fp.siteCategory], ['mgw', 'Shoes'], 'feed 120306 writes the full path in merchant_category');
  // Feed 20059 writes only the last folder in merchant_category ("Nette schoenen"): the full path decides.
  const f = be.classify({ name: 'Nette schoenen Pellet ACHILLE', brand: 'Pellet', feedCategory: 'Nette schoenen',
    info: { path: 'Schoenen > Nette schoenen > heren nette schoenen' }, url: 'https://www.spartoo.be/Pellet-ACHILLE-x1.php?sx=H' });
  assert.deepEqual([f.site, f.siteCategory, f.subcategory, f.name], ['mgw', 'Shoes', 'Shoes', 'Pellet Nette schoenen ACHILLE']);
  assert.ok(be.classify({ name: 'Kleden X', brand: 'X', feedCategory: 'Kleden', info: { path: 'Wonen > Kleden' },
    url: 'https://www.spartoo.be/X-x3.php?sx=H' }).reject);
  assert.match(nl.feedFiles('/x')[0], /AWIN_8412_19279\.csv\.gz$/);
  assert.equal(be.RULES.sameNameCheapest, true);
});

test('L267, L193: Avocadostore: Herren and Unisex to MGW, Kinder and Baby to KGW, bed linen to HGW; women, posters, erotic out', async () => {
  const a = await load('we-avocadostore-de');
  const m = a.classify({ name: 'HANDGEDRUCKT "Rabenflüsterer" Männer Zip Hoody Neutral', feedCategory: 'Bekleidung & Accessoires > Bekleidung > Überbekleidung' });
  assert.deepEqual([m.site, m.subcategory], ['mgw', 'Hoodies']);
  assert.equal(a.classify({ name: 'Ammann Herren Retro Short Bio-Baumwolle', feedCategory: 'Bekleidung & Accessoires > Bekleidung > Unterwäsche & Socken' }).subcategory, 'Underwear');
  assert.equal(a.classify({ name: 'Pure-Pure Damen und Herren Finger-Handschuhe Wollwalk', feedCategory: 'Bekleidung & Accessoires > Bekleidungsaccessoires > Handschuhe & Fausthandschuhe' }).subcategory, 'Gloves');
  assert.equal(a.classify({ name: 'MELAdi Kinder Sweater aus Biobaumwolle', feedCategory: 'Bekleidung & Accessoires > Bekleidung > Baby- & Kleinkindbekleidung' }).site, 'kgw');
  assert.match(a.classify({ name: 'FellHerz Damen Raglan Longsleeve Schaukelmädchen', feedCategory: 'Bekleidung & Accessoires > Bekleidung > Shirts & Tops' }).reject, /women/);
  assert.match(a.classify({ name: 'watapparel T-Shirt Frauen Hula Hoop', feedCategory: 'Bekleidung & Accessoires > Bekleidung > Shirts & Tops' }).reject, /women/);
  const h = a.classify({ name: 'Kayori Topper Spannbetttuch Baumwollsatin', feedCategory: 'Heim & Garten > Bett- und Haushaltswäsche > Bettwäsche' });
  assert.deepEqual([h.site, h.subcategory], ['hgw', 'Bed Sheet']);
  assert.equal(a.classify({ name: 'NJU LINEN Geschirrtuch aus Bio-Leinen', feedCategory: 'Heim & Garten > Bett- und Haushaltswäsche > Handtücher' }).subcategory, 'Table Linen');
  assert.ok(a.classify({ name: 'Photocircle Poster / Leinwandbild - Be Yourself', feedCategory: 'Heim & Garten > Dekoration > Kunst > Poster & Bildende Kunst' }).reject);
  assert.ok(a.classify({ name: 'Herren Massagegerät', feedCategory: 'Für Erwachsene > Erotik > Sexspielzeug' }).reject);
  assert.equal(typeof a.feedFiles, 'function');
});

test('L267: moebel.de (dry run only): furniture folders placed, kitchens out, one product in five read', async () => {
  const d = await load('we-moebel-de');
  const c = d.classify({ name: 'Sofa Dreams Ecksofa Ecksofa Monza L-Form in Stoff, Ecksofa, L-Form', feedCategory: 'Wohnen|Polstermöbel|Ecksofas > Ecksofa', url: 'https://www.moebel.de/p/1' });
  assert.deepEqual([c.subcategory, c.name], ['Sofa', 'Sofa Dreams Ecksofa Monza L-Form in Stoff']);
  assert.ok(d.classify({ name: 'Küchenzeile Sola 280 cm', feedCategory: 'Küchenmöbel|Küchenzeilen > Küchenzeile' }).reject);
  // A row of another folder gets no id at all (the planner skips it while reading).
  const row = { merchant_category: 'Küchenmöbel|Küchenzeilen > Küchenzeile', aw_deep_link: 'https://glp8.net/c/?si=20557&dl=p%2Fx', merchant_product_id: 'm1' };
  assert.equal(d.field('merchant_product_id', c2 => row[c2] || ''), '');
  assert.equal(d.RULES.maxPerSubcategory, 300);
});
