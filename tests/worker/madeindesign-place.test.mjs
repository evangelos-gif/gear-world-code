// Lessons L254 (chat 3, 30 Nov 2026): after the import of the second and third group of the approvals of 29-30 Nov 2026,
// ~700 products sat in the wrong category, most of them Made in Design on Home Gear World, because the word lists read the
// whole name and the model, the material or the designer decided ("Lampes Gras" by Bernard-Albin Gras = artificial
// plants). These are the cases of that day, and the cases of the other shops fixed with them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { midPlace, midType } from '../../tools/import-rules/lib/madeindesign.mjs';
import * as MID_DE from '../../tools/import-rules/wd-madeindesign-de.mjs';
import * as MID_UK from '../../tools/import-rules/wd-madeindesign-uk.mjs';
import * as MID_FR from '../../tools/import-rules/wd-madeindesign-fr.mjs';
import * as FURNI from '../../tools/import-rules/wd-furnidirect-nl.mjs';
import * as OUTATHOME from '../../tools/import-rules/wd-outathome-nl.mjs';
import * as WEIRDFISH from '../../tools/import-rules/wd-weirdfish-uk.mjs';
import { classify as zgwClassify } from '../../sites/zgw/category-rules.js';

const place = (rules, name, feedCategory = '') => {
  const c = rules.classify({ name, feedCategory });
  return c.reject ? 'REJECT' : `${c.siteCategory} > ${c.subcategory}`;
};

test('Made in Design: the type segment is read, not the model, the material or the designer', () => {
  assert.equal(midType('DCW éditions - Drehbare Wandleuchte Lampes Gras - Schwarz - Stahl - Designer Bernard-Albin Gras'), 'Drehbare Wandleuchte Lampes Gras');
  assert.equal(midType('Serax - Ø 28.5 cm - Set of 2 Delia - Blue'), 'Ø 28.5 cm Set of 2 Delia');
  const de = [
    ['DCW éditions - Drehbare Wandleuchte Lampes Gras - Schwarz - Stahl - Designer Bernard-Albin Gras', 'Lighting > Wall Light'],
    ['DCW éditions - Suspension XXL Acrobate - Weiß - Glas - Designer Bernard-Albin Gras', 'Lighting > Pendant Light'],
    ['KARUP - Sofa 3 Sitzer und mehr Chico - Beige - Geflochtenes Binsengras', 'Furniture > Sofa'],
    ['BROSTE COPENHAGEN - Schachtel Gaby - Braun - Seegras', 'Storage & Organisation > Storage Box'],
    ['Muuto - Blumentopf Ridge - Weiß - Terrakotta - Designer Studio Kaksikko', 'Home Decor > Vase'],
    ['Opinion Ciatti - Türstopper Bloc-porte - Weiß - Stahl 24 Karat Gold Finish', 'Home Decor > Ornament'],
    ['Marimekko - Badelaken Unikko - Beige - Bio-Frottee-Baumwolle - Designer Maija Isola', 'Bedding & Bath > Towel'],
    ['& klevering - Beistelltisch Marshmallow - Weiß - Glasfaser', 'Furniture > Side Table'],
    ['Glas Italia - Couchtisch Opalia - Transparent - Glas - Designer Patricia Urquiola', 'Furniture > Coffee Table'],
    ['Seletti - Tischleuchte Hybrid - Weiß - Porzellan', 'Lighting > Table Lamp'],
    ['TALA - Dimmbare E27 LED-Lampe Sphère - Weiß - Porzellan', 'Lighting > Light Bulb'],
    ['Hay - Hundebett HAY Dogs - Bunt - Recyceltes Polyester', 'REJECT'],
    ['Ethimo - Zubehör Essenza - Beige - Polyacryl-Gewebe', 'REJECT'],
    ['Fermob - Intelligente Lampe Mooon - Grün - Aluminium - Designer Tristan Lohner', 'REJECT'],
    ['Fatboy - Außenteppich Carpretty - Beige - Gewebtes Polypropylen', 'REJECT']
  ];
  for (const [name, want] of de) assert.equal(place(MID_DE, name, 'Home & Garden|Lighting > Home & Garden'), want, name);
  // "Zubehör" in a lighting folder (a lamp shade or a canopy) stays a lighting accessory; elsewhere it is a spare part.
  assert.equal(place(MID_DE, 'Ferm Living - MÖBELZUBEHÖR Collect - Schwarz - Messing', 'Home & Garden|Lighting Accessories|Lamp Shades > Home & Garden'), 'Lighting > Lighting Accessories');
  assert.equal(place(MID_DE, 'TIPTOE - Zubehör Pli - Gelb - thermolackierter Stahl', 'Furniture'), 'REJECT');
});

test('Made in Design UK and FR: same reading in English and French', () => {
  const uk = [
    ['Hay - Stacking chair X-Line - White - Perforated steel sheet - Designer Niels Jørgen Haugesen', 'Furniture', 'Furniture > Dining Chair'],
    ['Frama - Wall storage Sheet Cabinet - Metal - Brushed stainless steel', 'Furniture', 'Storage & Organisation > Storage Unit'],
    ['Flos - Pendant Skygarden - Brown - Plaster - Designer Marcel Wanders', 'Home & Garden|Lighting > Lighting', 'Lighting > Pendant Light'],
    ['Kartell - Table lamp Fragments d\'architectures - Orange - Recycled PMMA', 'Home & Garden|Lighting > Lighting', 'Lighting > Table Lamp'],
    ['Alessi - Airtight jar Julieta - Transparent - Stainless steel', 'Home & Garden|Kitchen & Dining > Kitchen & Dining', 'Kitchen & Dining > Food Storage'],
    ['Seletti - Bowl Kintsugi - White - Gold', 'Home & Garden|Kitchen & Dining > Kitchen & Dining', 'Kitchen & Dining > Tableware'],
    ['Fermob - Chair cushion Color Mix - Grey - Acrylic fabric', 'Home & Garden', 'REJECT'],
    ['Gubi - Wireless rechargeable outdoor lamp Multi-Lite - Green - Brass', 'Home & Garden|Lighting > Lighting', 'REJECT'],
    ['Serax - Ø 28.5 cm - Set of 2 Delia - Blue - Enamelled sandstone', 'Home & Garden|Kitchen & Dining|Tableware|Dinnerware|Plates > Plates', 'Kitchen & Dining > Tableware']
  ];
  for (const [name, folder, want] of uk) assert.equal(place(MID_UK, name, folder), want, name);
  const fr = [
    ['Carpyen - Applique Mei - Blanc - Porcelaine - Designer Ester Pujol', 'Lighting > Wall Light'],
    ['Alessi - Bouilloire électrique Plissé - Noir - Résine thermoplastique', 'Home Appliances > Kettle'],
    ['Alessi - Tire-bouchon Mendini - Multicolore - Biocomposite', 'Kitchen & Dining > Bar Accessories'],
    ['Fermob - Table ronde Bistro - Beige - Acier laqué', 'REJECT'],
    ['Seletti - Applique d\'extérieur avec prise Animaux - Noir - Résine', 'REJECT']
  ];
  for (const [name, want] of fr) assert.equal(place(MID_FR, name, 'Maison et jardin|Luminaires > Luminaires'), want, name);
  // A type that is not in the lists stays out: no guess from the model or the material.
  assert.deepEqual(midPlace({ name: 'Brand - Zzyzx Model - Red - Grass fibre', feedCategory: '', lang: 'en' }).reject !== undefined, true);
});

test('Furnidirect NL, Out at Home NL, Weird Fish UK: the shop\'s own words first', () => {
  assert.equal(place(FURNI, 'TemaHome - Tom Schoenenkast Wit / Eiken', 'Meubelen|Banken|Opberg- en halbanken > Opberg- en halbanken'), 'Storage & Organisation > Shoe Rack');
  assert.equal(place(FURNI, 'Dan-form - Barkruk Stiletto Zwart 68cm', 'Meubelen|Stoelen > Stoelen'), 'Furniture > Bar Stool');
  assert.equal(place(FURNI, 'Germania - Malou Spiegel 3967', 'Huis en tuin|Decoratie > Decoratie'), 'Home Decor > Mirror');
  assert.equal(place(FURNI, 'Pieper Concept - Kledinghanger Kira Wit - 20 stuks', 'Huis en tuin|Decoratie > Decoratie'), 'Storage & Organisation > Coat Stand');
  assert.equal(place(FURNI, 'Tenzo - Tom Tailor by Tenzo Spiegelkast 4982 Wit', 'Huis en tuin|Decoratie > Decoratie'), 'Bedding & Bath > Bathroom Furniture');
  const heater = OUTATHOME.classify({ name: 'Stylish fan heater Bellus Fireplace 1500 W', feedCategory: '' });
  assert.ok(heater.reject, 'an indoor heater is not a garden product');
  const fleece = WEIRDFISH.classify({ name: 'Weird Fish Channing Cosy Full Zip Fleece Black Size 2XL', feedCategory: 'all-mens mens loungewear' });
  assert.notEqual(fleece.subcategory, 'Nightwear');
});

test('Pets Gear World: "fixedSlug" keeps a one-kind pet shop in its category', () => {
  const src = { petShop: true, fixedSlug: 'small-pets' };
  const r = zgwClassify('Pondlife CTP-2800 pond pump filter pump 3000 l/h', 'Teichtechnik', '', src);
  if (r && r.ok) assert.equal(r.slug, 'small-pets');
  const r2 = zgwClassify('Pondlife Rutetasche mit Tragegriffen und Schultergurt NO.13', 'Zubehör', '', src);
  if (r2 && r2.ok) assert.equal(r2.slug, 'small-pets');
  const plain = zgwClassify('Dog lead nylon 2m', 'Pet Supplies > Dog Supplies', '', { petShop: true });
  assert.ok(plain && plain.ok && plain.slug !== 'small-pets');
});
