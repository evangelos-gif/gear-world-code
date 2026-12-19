// Kids-World (Daisycon programme 19868, «Kids-World (INT)», kids-world.com, euros) on Kids' Gear World (wave K3, chat 3,
// 19 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for Germany, Austria and the other countries of the list, at
// most 50,000 per very big shop). The Danish children's shop has seven feeds (nl, no, sv, fi, de, fr, da); the German one
// (feed 7683, euros) is used, shown in Germany and Austria in German. Feed of 19 Dec 2026: 219,040 rows, one per size,
// names «<brand> <type> - <model> - <colour> - <brand> - <size> - <shop folder>» («Joha Babymütze - Grün Meliert - Joha -
// 41 cm - Babymützen») and Google-style German folders («Bekleidung & Accessoires|Schuhe», «Spielzeuge & Spiele|Puzzles &
// Geduldspiele|Puzzles», «Baby & Kleinkind|…|Schnuller & Beißringe»). One card per model and colour: the shop's product
// number before its dash («426252-6516063», the part after the dash is the size). The card drops the brand, size and
// folder at the end. The folder places each card in KGW's own groups; shoes and socks by their German word. Books (many
// in Danish), body care, gift cards and what no folder places stay out. At most 6,000 per group.
import { legacyB, END, KC, KT, KB, KS, KA, KH } from './lib/wave-b.mjs';

const SB = 'School & Backpacks', SO = 'Sports & Outdoors';
const SHOE = [
  [KS, 'Winter Boots', END(['winterstiefel', 'thermostiefel', 'gummistiefel', 'schneestiefel', 'stiefel', 'stiefeletten', 'boots'])],
  [KS, 'Slippers', END(['hausschuhe', 'krabbelschuhe', 'pantoffeln', 'lauflernschuhe'])],
  [KS, 'Trainers', END(['sneakers', 'sneaker', 'turnschuhe', 'laufschuhe', 'fußballschuhe', 'hallenschuhe', 'sportschuhe'])],
  [KS, 'Shoes', /\p{L}/u]
];
const S = legacyB({
  key: 'wk-kidsworld-de', network: 'daisycon', advertiserId: 19868, retailer: 'Kids-World DE', site: 'kgw', language: 'de',
  shopUrl: 'https://www.kids-world.com/', minPrice: 4, maxPrice: 400, maxPerSubcategory: 6000,
  // «<brand> <type> - <model> - <colour> - <brand> - <size> - <folder>»: the card keeps the part before the brand again.
  name: n => { const p = String(n).split(/\s+-\s+/); return p.length >= 4 ? p.slice(0, -3).join(' - ') : n; },
  not: [
    [/Medien\|Bücher|Gesundheit & Schönheit|Geschenkgutschein|Gutschein/i, 'books (many in Danish), body care or a gift card (not listed on KGW)'],
    [/Erwachsene|Damen\b|Herren\b/i, 'an adult size (KGW lists children\'s products)']
  ],
  pathPlaces: [
    [/Bekleidung & Accessoires\|Schuhe|Sportartikel\|Athletik\|Fußball|Badeschuhe/i, KS, 'Shoes'],
    [/Unterwäsche & Socken/i, KC, 'Clothing'],
    [/Nachtwäsche|Schlafanzüge|Bademäntel/i, KC, 'Nightwear & Loungewear'],
    [/Kostüme/i, KT, 'Toys & Games'],
    [/Bekleidungsaccessoires|Sonnenbrillen|\|Schmuck/i, KA, 'Accessories'],
    [/^Bekleidung & Accessoires/i, KC, 'Clothing'],
    [/Stofftiere|Kuscheltiere/i, KT, 'Stuffed Animals & Cuddly Toys'],
    [/Zubehör für Puppen/i, KT, 'Doll & Action Figure Accessories'],
    [/Spielzeugfiguren\|Puppen/i, KT, 'Dolls'],
    [/Action- & Spielzeugfiguren/i, KT, 'Action & Toy Figures'],
    [/Puppen, Spielkombinationen/i, KT, 'Dolls, Playsets & Toy Figures'],
    [/Spielteig|Knetmasse/i, KT, 'Play Dough & Putty'],
    [/Malen & Zeichnen|Kunst & Unterhaltung\|Hobby/i, KT, 'Arts & Crafts'],
    [/Puzzles/i, KT, 'Jigsaw Puzzles'],
    [/Spielzeuge & Spiele\|Spiele/i, KT, 'Board Games'],
    [/Spielzeugautos|Spielzeugfahrzeuge/i, KT, 'Toy Cars'],
    [/Bausteine|Bauspielzeug/i, KT, 'Construction Set Toys'],
    [/Spielzeugküchen/i, KT, 'Toy Kitchens & Play Food'],
    [/Bad-Spielzeug/i, KB, 'Bath Toys'],
    [/^Spielzeuge & Spiele/i, KT, 'Toys & Games'],
    [/Schnuller|Beißringe/i, KB, 'Dummies & Teethers'],
    [/Baby-Aktiv-Spielzeug|Babyspielwaren/i, KB, 'Baby Activity Toys'],
    [/Spucktücher|Stillen & Füttern|Tafelgeschirr/i, KB, 'Nursing & Feeding'],
    [/Babytransport/i, KB, 'Baby Pushchair & Pram Accessories'],
    [/Baby- & Kleinkindmöbel/i, KB, 'Baby & Toddler Furniture'],
    [/^Baby & Kleinkind/i, KB, 'Baby & Toddler'],
    [/Rucksäcke/i, SB, 'School Bags'],
    [/^Taschen & Gepäck/i, KA, 'Bags & Backpacks'],
    [/Brotdosen|Wasserflaschen|Thermosflaschen|Essens- & Getränkebehälter/i, SB, 'Lunch Boxes & Bags'],
    [/Federmäppchen|Schreibwerkzeugzubehör/i, SB, 'Pencil Cases'],
    [/^Bürobedarf/i, SB, 'Stationery & Art Supplies'],
    [/^Heim & Garten/i, KH, 'Bedroom & Home'],
    [/Skaten|Radsport|Outdoor-Aktivitäten|^Sportartikel/i, SO, 'Sports & Outdoors']
  ],
  pathOnly: 'a folder of the shop that KGW does not list'
});
export const RULES = S.RULES;
export const field = S.field;
export const displayName = S.displayName;
export const rowInfo = S.rowInfo;
// One card per model and colour: the shop's number before its dash (the part after it is the size).
export const productKey = get => {
  const id = String(get('merchant_product_id') || '').trim();
  const m = /^(\d{3,9})-\d+$/.exec(id);
  return m ? `kw-${m[1]}` : (id || String(get('aw_product_id') || ''));
};
// Shoes and socks by the type word, the first part of the card name («Bisgaard Winterstiefel - Pixie - Dark Brown»).
const SOCKS = END(['socken', 'söckchen', 'strumpfhose', 'strumpfhosen', 'stoppersocken', 'kniestrümpfe']);
export function classify(args) {
  const c = S.classify(args);
  if (c.reject) return c;
  const head = String(c.name).split(/\s+-\s+/)[0];
  let sub = c.subcategory;
  if (c.siteCategory === KS) sub = SHOE.find(([, , re]) => re.test(head))[1];
  else if (c.siteCategory === KC && sub === 'Clothing' && SOCKS.test(head)) sub = 'Socks';
  return { site: c.site, siteCategory: c.siteCategory, subcategory: sub, name: c.name };
}
