// Kastner & Oehler (Awin advertiser 13643), the Austrian department store, on Women's, Men's, Kids' and Home Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Two shops, one per country and address: feed 32165 = kastner-oehler.at (Austria), feed 69865 = kastner-oehler.de (Germany).
// Feeds of 14 Nov 2026: 124,177 and 114,294 rows, one per size, of 42,472 and 36,727 pages: one card per page. The feed writes
// every folder of the product in merchant_product_category_path, separated by commas, and leaves merchant_category empty; the
// deepest folder under Damen, Herren, Kinder, Beauty or Home decides. The names end with the colour and « | size»: the size goes.
import { join } from 'node:path';
import { rulesOf, shopOf, noSale, clean } from './wave-a.mjs';

const W = 'wgw', M = 'mgw', K = 'kgw', H = 'hgw';
const C = 'Clothing', S = 'Shoes', B = 'Bags & Accessories', F = 'Beauty & Fragrances', G = 'Grooming & Fragrances';
// [folder, site, category, subcategory]; the first that matches the folder wins.
const PLACES = [
  // Women
  [/^Damen > Bekleidung > Wäsche & Homewear > (?:Nachtw|Lounge|Bademäntel|Homewear)/, W, C, 'Nightwear'], [/^Damen > Bekleidung > Wäsche & Homewear > Socken/, W, C, 'Socks'],
  [/^Damen > Bekleidung > Wäsche & Homewear > Strumpf/, W, C, 'Tights & Stockings'], [/^Damen > Bekleidung > Wäsche & Homewear/, W, C, 'Underwear'],
  [/^Damen > Bekleidung > (?:Pullover|Strick)/, W, C, 'Knitwear'], [/^Damen > Bekleidung > Shirts & Tops > (?:T Shirts|Polo)/, W, C, 'T-Shirts'], [/^Damen > Bekleidung > (?:Shirts|Blusen)/, W, C, 'Tops & Blouses'],
  [/^Damen > Bekleidung > Hosen & Shorts > Shorts/, W, C, 'Shorts'], [/^Damen > Bekleidung > (?:Hosen|Leggings)/, W, C, 'Trousers'], [/^Damen > Bekleidung > Jeans/, W, C, 'Jeans'],
  [/^Damen > Bekleidung > (?:Jacken|Mäntel|Blazer|Westen)/, W, C, 'Jackets & Coats'], [/^Damen > (?:Bekleidung > Kleider|Tracht > Dirndl)/, W, C, 'Dresses'],
  [/^Damen > Bekleidung > Röcke/, W, C, 'Skirts'], [/^Damen > Bekleidung > Sweater/, W, C, 'Sweatshirts'], [/^Damen > (?:Bekleidung|Tracht) > /, W, C, 'Clothing'],
  [/^Damen > Schuhe > (?:Sneaker)/, W, S, 'Trainers'], [/^Damen > Schuhe > (?:Boots|Stiefel)/, W, S, 'Boots'], [/^Damen > Schuhe > (?:Sandal|Pantolet|Flip)/, W, S, 'Sandals'],
  [/^Damen > Schuhe > Hausschuhe/, W, S, 'Slippers'], [/^Damen > Schuhe > (?:Pumps|High)/, W, S, 'Heels'], [/^Damen > Schuhe > \S/, W, S, 'Shoes'],
  [/^Damen > Taschen > (?:Geldb|Taschenzubehör)/, W, B, 'Wallets & Purses'], [/^Damen > Taschen > \S/, W, B, 'Bags'], [/^Damen > Accessoires > Sonnenbrillen/, W, B, 'Sunglasses'],
  [/^Damen > Accessoires > Schals/, W, B, 'Scarves'], [/^Damen > Accessoires > Mützen/, W, B, 'Hats'], [/^Damen > Accessoires > Gürtel/, W, B, 'Belts'], [/^Damen > Accessoires > Handschuhe/, W, B, 'Gloves'],
  [/^Damen > Accessoires > Schmuck/, W, "Women's Jewellery", 'Jewellery'],
  // Men
  [/^Herren > Bekleidung > Wäsche & Homewear > (?:Nachtw|Lounge|Bademäntel|Homewear)/, M, C, 'Nightwear'], [/^Herren > Bekleidung > Wäsche & Homewear > Socken/, M, C, 'Socks'],
  [/^Herren > Bekleidung > Wäsche & Homewear/, M, C, 'Underwear'], [/^Herren > Bekleidung > (?:Pullover|Strick)/, M, C, 'Knitwear'], [/^Herren > Bekleidung > Poloshirts/, M, C, 'T-Shirts'],
  [/^Herren > Bekleidung > Shirts/, M, C, 'T-Shirts'], [/^Herren > Bekleidung > Hemden/, M, C, 'Shirts'], [/^Herren > Bekleidung > (?:Anzüge|Sakkos|Smoking)/, M, C, 'Suits'],
  [/^Herren > Bekleidung > (?:Hosen & Shorts > Shorts|Bademode)/, M, C, 'Shorts'], [/^Herren > Bekleidung > Hosen/, M, C, 'Trousers'], [/^Herren > Bekleidung > Jeans/, M, C, 'Jeans'],
  [/^Herren > (?:Bekleidung > (?:Jacken|Mäntel|Westen|Gilets)|Tracht > (?:Gilets|Janker|Jacken))/, M, C, 'Jackets'], [/^Herren > Bekleidung > Sweater & Sweatjacken > Hoodies/, M, C, 'Hoodies'],
  [/^Herren > Bekleidung > Sweater/, M, C, 'Sweatshirts'], [/^Herren > (?:Bekleidung|Tracht) > /, M, C, 'Clothing'],
  [/^Herren > Schuhe > Sneaker/, M, S, 'Trainers'], [/^Herren > Schuhe > (?:Boots|Stiefel)/, M, S, 'Boots'], [/^Herren > Schuhe > (?:Sandal|Pantolet|Flip)/, M, S, 'Sandals'],
  [/^Herren > Schuhe > Hausschuhe/, M, S, 'Slippers'], [/^Herren > Schuhe > \S/, M, S, 'Shoes'],
  [/^Herren > Taschen > Geldb/, M, B, 'Wallets & Purses'], [/^Herren > Taschen > \S/, M, B, 'Bags'], [/^Herren > Accessoires > Sonnenbrillen/, M, B, 'Sunglasses'],
  [/^Herren > Accessoires > Schals/, M, B, 'Scarves'], [/^Herren > Accessoires > Mützen/, M, B, 'Hats'], [/^Herren > Accessoires > Gürtel/, M, B, 'Belts'], [/^Herren > Accessoires > Handschuhe/, M, B, 'Gloves'],
  [/^Herren > Accessoires > (?:Krawatten|Fliegen|Einstecktücher)/, M, B, 'Ties'],
  // Children
  [/^Kinder > Bekleidung > (?:Socken|Strumpf)/, K, C, 'Socks'], [/^Kinder > Bekleidung > Wäsche > (?:Pyjama|Nacht)/, K, C, 'Nightwear & Loungewear'], [/^Kinder > Bekleidung/, K, C, 'Clothing'],
  [/^Kinder > Schuhe > Sneaker/, K, S, 'Trainers'], [/^Kinder > Schuhe > Hausschuhe/, K, S, 'Slippers'], [/^Kinder > Schuhe/, K, S, 'Shoes'],
  [/^Kinder > Schule & Co\. > (?:Feder)/, K, 'School & Backpacks', 'Pencil Cases'], [/^Kinder > Schule & Co\. > (?:Schultasch|Sporttasch|Kindergarten|Rucks)/, K, 'School & Backpacks', 'School Bags'],
  [/^Kinder > Kuscheltiere/, K, 'Toys & Games', 'Stuffed Animals & Cuddly Toys'], [/^Kinder > Accessoires/, K, 'Accessories', 'Accessories'],
  // Beauty
  [/^Beauty > Düfte\s+> Herrend\S+ > Duftsets/, M, G, 'Gift sets'], [/^Beauty > Düfte\s+> Herren/, M, G, 'Fragrance'], [/^Beauty > Düfte\s+> (?:Damen|Unisex)\S*(?: Düfte)? > Duftsets/, W, F, 'Gift sets'],
  [/^Beauty > Düfte\s+> (?:Damen|Unisex)/, W, F, 'Fragrance'], [/^Beauty > Make-Up > Nägel/, W, F, 'Nails'], [/^Beauty > Make-Up/, W, F, 'Make-up'], [/^Beauty > Haar/, W, F, 'Hair care'],
  [/^Beauty > Pflege > Körper/, W, F, 'Bath & body'], [/^Beauty > (?:Pflege|Sonne)/, W, F, 'Skincare'],
  // Home
  [/^Home > Schlafzimmer > Bettw/, H, 'Bedding & Bath', 'Bed Linen'], [/^Home > Schlafzimmer > (?:Leint|Spann)/, H, 'Bedding & Bath', 'Bed Sheet'], [/^Home > Schlafzimmer > (?:Kopfkissen|Nackenk)/, H, 'Bedding & Bath', 'Pillow'],
  [/^Home > Schlafzimmer > (?:Bettdecken|Decken|Daunen)/, H, 'Bedding & Bath', 'Duvet'], [/^Home > Badezimmer > (?:Bade- & Dusch|Handt|Gäste|Sauna|Wasch)/, H, 'Bedding & Bath', 'Towel'],
  [/^Home > Badezimmer > Bade(?:matten|teppiche)/, H, 'Bedding & Bath', 'Bath Mat'], [/^Home > Badezimmer/, H, 'Bedding & Bath', 'Bathroom Accessories'],
  [/^Home > Küche > Kochgeschirr > Pfannen/, H, 'Kitchen & Dining', 'Frying Pan'], [/^Home > Küche > Kochgeschirr/, H, 'Kitchen & Dining', 'Cookware'], [/^Home > Küche > Messer/, H, 'Kitchen & Dining', 'Kitchen Knives'], [/^Home > Küche > (?:Elektro|Küchengeräte)/, H, 'Home Appliances', 'Small Appliances'],
  [/^Home > Küche/, H, 'Kitchen & Dining', 'Kitchen Utensil'], [/^Home > Tisch & Bar > Tischw/, H, 'Kitchen & Dining', 'Table Linen'], [/^Home > Tisch & Bar > (?:Glas|Gläser)/, H, 'Kitchen & Dining', 'Glassware'],
  [/^Home > Tisch & Bar > Besteck/, H, 'Kitchen & Dining', 'Cutlery'], [/^Home > Tisch & Bar/, H, 'Kitchen & Dining', 'Tableware'], [/^Home > Tee & Kaffee/, H, 'Kitchen & Dining', 'Drinkware'],
  [/^Home > Home-Deko > (?:Wohndecken|Plaid)/, H, 'Home Decor', 'Throw'], [/^Home > Home-Deko > (?:Raum|Kerzen|Duft)/, H, 'Home Decor', 'Home Fragrance'],
  [/^Home > Home-Deko > (?:Zierk|Kissen|Deko-?k)/, H, 'Home Decor', 'Cushion'], [/^Home > Home-Deko > Vasen/, H, 'Home Decor', 'Vase'], [/^Home > Home-Deko/, H, 'Home Decor', 'Ornament']
];
const NOT = /gutschein|geschenkkarte|nahrungserg|kapseln|bücher|buch\b|wein\b|champagner|gin\b|likör|pralinen|schokolade|\btee\b(?! ?(?:kanne|tasse))|tester|\bprobe\b/i;

// The deepest folder the list knows: the one whose place comes from the longest path.
export function kastnerPlace(paths) {
  const all = String(paths || '').split(',').map(p => p.replace(/^Shop > Alle Artikel > Mode für Damen & Herren/, '').replace(/^\s*>\s*/, '').trim()).filter(Boolean)
    .sort((a, b) => b.split(' > ').length - a.split(' > ').length);
  for (const p of all) for (const [re, site, siteCategory, subcategory] of PLACES) if (re.test(p)) return { site, siteCategory, subcategory };
  return null;
}

export function kastnerShop({ key, retailer, host, feed }) {
  const RULES = rulesOf({ key, advertiserId: 13643, retailer, currency: 'EUR', shop: shopOf(host), sites: ['wgw', 'mgw', 'kgw', 'hgw'],
    minPrice: 5, maxPrice: 3000, maxPerSubcategory: 20000 });
  const displayName = name => noSale(clean(String(name || '').replace(/\s*\|[^|]*$/, ''))).trim();
  const classify = ({ name, feedCategory = '' }) => {
    const n = displayName(name);
    if (!n) return { reject: 'no name' };
    if (NOT.test(n)) return { reject: 'voucher, food, drink, book, supplement or tester' };
    const p = kastnerPlace(feedCategory);
    return p ? { ...p, name: n } : { reject: 'no folder of clothes, shoes, bags, beauty, home or children the sites show' };
  };
  const field = (c, column) => (c === 'merchant_category' ? column('merchant_category') || column('merchant_product_category_path') : column(c));
  const feedFiles = archive => [join(archive, `AWIN_13643_${feed}.csv.gz`)];
  return { RULES, displayName, classify, field, feedFiles };
}
