// Import rules for Vevor FR (CJ advertiser 6050938, vevor.fr, euros) on Construction Gear World (workshop, site and
// vehicle-servicing tools), Garden Gear World (garden machinery, pools, BBQs, fencing, shade) and Home Gear World
// (small kitchen appliances, craft machines, heaters and fans, rugs, bathroom taps and showers, office desks and chairs).
// Thursday 3 Dec 2026 command (the feed profile of 1 Dec 2026 22:39, plan block «1/12 ~22:50»), chat 3, list
// tools/massive/wave-g-1203.json (lessons L266). Feed of 1 Dec 2026: 23,596 rows with French names in about 300 shop
// folders ("Outils > Outil électrique > Scies"), placed by the folder. Chat 7 (1 Dec 2026): only the French view, in French
// (line FR fr in sites/_shared/wave-g.js; CGW gets its first French view group, GGW its tenth, HGW already has one).
// Its fitness and outdoor-sports folders go to Sporty Gear World (sites/sgw/sources.json). Its pet folders stay out: on
// Pets Gear World the dry run of 2 Dec 2026 placed only 89 of them, many badly (cat shelves under walking, livestock
// feeders and beehives under birds). Car accessories (roof bars, towing, truck boxes, camper parts), spare parts, commercial kitchen machines, brewing equipment,
// mobility aids, lab equipment, music keyboards and electronics stay out (no place on these sites, or not allowed).
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-vevor-fr', network: 'cj', advertiserId: 6050938, retailer: 'Vevor FR', currency: 'EUR',
  shop: shopOf('vevor.fr'), sites: ['cgw', 'ggw', 'hgw'], minPrice: 10, maxPrice: 6000, maxPerSubcategory: 300 });

// The card name: the feed's French name without a sale word (L107), up to its first comma when what comes before says
// what the product is ("VEVOR Cric Rouleur Hydraulique 3 t, Levage 85-495 mm, ..." -> "VEVOR Cric Rouleur Hydraulique
// 3 t"), and never longer than 120 characters (cut at a word).
export const displayName = name => {
  let n = noSale(String(name || '')).replace(/\s+\|\s+.*$/u, '').replace(/\s{2,}/g, ' ').trim();
  const comma = n.indexOf(', ');
  if (comma >= 24) n = n.slice(0, comma);
  if (n.length > 120) n = n.slice(0, 120).replace(/\s+\S*$/u, '');
  return n.replace(/[\s,;:–-]+$/u, '').trim();
};

// [folder path pattern (lower case, "L1 > L2 > L3"), site, category, subcategory]; the first match wins. A null site is
// a folder that stays out (the reason is the fourth field).
const OUT = (re, why) => [re, null, null, why];
const C = (re, cat, sub) => [re, 'cgw', cat, sub];
const G = (re, cat, sub) => [re, 'ggw', cat, sub];
const H = (re, cat, sub) => [re, 'hgw', cat, sub];
const GB = 'Garden Buildings, Fencing & Storage', GF = 'Garden Furniture & Outdoor Living', PG = 'Power Garden Tools', PL = 'Plants, Growing & Garden Care';
const PLACES = [
  // Never here: other sites, parts, commercial machines, medical aids, alcohol brewing, lab, music, electronics.
  OUT(/^sports et plein air\b/, 'a sports or camping folder (Sporty Gear World takes the fitness and sports ones)'),
  OUT(/fournitures pour animaux|portes pour animaux/, 'a pet folder (no line for it: the French pet folders place badly on Pets Gear World)'),
  OUT(/pi[eè]ces de rechange|pi[eè]ces d'[ée]quipement motoris|pi[eè]ces de mobilier|pi[eè]ces automobiles|accessoires de meubles et pi[eè]ces|pi[eè]ces pour/, 'spare parts'),
  OUT(/^auto et moto > (accessoires pour camions|fournitures de camping-car|[ée]quipement de remorquage|porteurs de cargaison|accessoires ext[ée]rieurs de voiture|accessoires d'int[ée]rieur de voiture)/, 'a car accessory (not a workshop tool)'),
  OUT(/commercia|industrielle|machines? [àa] gla[çc]|pour restaurants/, 'a commercial kitchen machine or restaurant shelving'),
  OUT(/[ée]quipement de brassage/, 'brewing equipment (alcohol, never on the sites)'),
  OUT(/^sant[ée] et bien-[êe]tre|rehausseurs de si[èe]ge|si[èe]ges de douche|fauteuils de massage|g[ée]n[ée]rateurs d'ozone/, 'a mobility or health aid'),
  OUT(/^industriel et scientifique|^instruments de musique|^autre\b|^[ée]quipement [ée]lectrique > ([ée]lectronique|[ée]nergies renouvelables)/, 'no place for this folder on these sites'),
  OUT(/^mobiliers > mobilier pour enfants|s[ée]parateurs de pi[èe]ce|bo[îi]tes aux lettres|^rev[êe]tements de sol > rev[êe]tements de sol pour salle de sport|mat[ée]riel de d[ée]m[ée]nagement|ensembles pour aire de jeux|fournitures cvc/, 'no place for this folder on these sites'),
  // Construction Gear World.
  C(/^outils > (outil [ée]lectrique|accessoires de outils [ée]lectriques|outils pour compresseur)/, 'Power Tools', 'Power Tools'),
  C(/^outils > soudage/, 'Site Equipment', 'Industrial Equipment'),
  C(/^outils > outils manuels/, 'Hand Tools', 'Hand Tools'),
  C(/^outils > outils de menuiserie/, 'Power Tools', 'Power Tools'),
  C(/^outils > stockage des outils|^stockage et organisation > rangement de garage/, 'Site Equipment', 'Storage & Site Containers'),
  C(/^outils > s[ûu]ret[ée] et s[ée]curit[ée] > coffres-forts/, 'Site Equipment', 'Storage & Site Containers'),
  C(/^outils > s[ûu]ret[ée] et s[ée]curit[ée]/, 'PPE', 'PPE'),
  C(/^auto et moto > ([ée]quipement de magasin|outils de m[ée]canique|accessoires pour pneus|syst[èe]mes de charge de batterie)/, 'Hand Tools', 'Vehicle Servicing'),
  C(/^mat[ée]riaux de construction > ([ée]quipement de manutention|b[ée]ton|quais et mat[ée]riel)/, 'Site Equipment', 'Industrial Equipment'),
  C(/^plomberie > pompes hydrauliques/, 'Site Equipment', 'Industrial Equipment'),
  C(/^mat[ée]riaux de construction|^quincaillerie|^plomberie > vannes|^portes et fen[êe]tres > (portes int[ée]rieures|accessoires de porte|accessoires pour portes de garage)/, 'Hand Tools', 'DIY'),
  C(/^plomberie > (outils de plomberie|pompe [àa] vide)/, 'Hand Tools', 'Plumbing Tools'),
  C(/^peinture/, 'Hand Tools', 'Painting & Decorating'),
  C(/^rev[êe]tements de sol > fournitures de rev[êe]tement de sol/, 'Hand Tools', 'Hand Tools'),
  C(/^rev[êe]tements de sol > rev[êe]tement de sol du garage/, 'Site Equipment', 'DIY'),
  C(/^[ée]quipement [ée]lectrique > (outils [ée]lectriques|bo[îi]tes [ée]lectriques)/, 'Hand Tools', 'Hand Tools'),
  C(/^[ée]quipement [ée]lectrique > distribution/, 'Site Equipment', 'Industrial Equipment'),
  C(/^[ée]quipement de s[ée]curit[ée]/, 'Site Equipment', 'Industrial Equipment'),
  C(/^v[êe]tements de travail/, 'Workwear', 'Workwear'),
  C(/^nettoyage > outils de nettoyage > nettoyeurs [àa] ultrasons/, 'Site Equipment', 'Industrial Equipment'),
  // Garden Gear World.
  G(/tron[çc]onneuses/, PG, 'Chainsaws & Accessories'),
  G(/tondeuses/, PG, 'Lawnmowers & Accessories'),
  G(/^ext[ée]rieur > [ée]quipement motoris[ée] ext[ée]rieur/, PG, 'Outdoor Power Tools'),
  G(/^ext[ée]rieur > centre de jardinage > serres/, GB, 'Greenhouses'),
  G(/^ext[ée]rieur > centre de jardinage > (jardini[èe]res|bac potager|supports pour plantes)/, PL, 'Pots & planters'),
  G(/^ext[ée]rieur > centre de jardinage > jardinage hydroponique/, PL, 'Hydroponics'),
  G(/^ext[ée]rieur > centre de jardinage > arrosage/, 'Watering & Irrigation', 'Irrigation Systems'),
  G(/^ext[ée]rieur > centre de jardinage > cl[ôo]tures/, GB, 'Fencing & screening'),
  G(/^ext[ée]rieur > centre de jardinage > d[ée]coration/, GF, 'Garden Ornaments'),
  G(/^ext[ée]rieur > centre de jardinage > fournitures d'am[ée]nagement/, GB, 'Decking & landscaping'),
  G(/^ext[ée]rieur > centre de jardinage/, 'Garden Tools', 'Other Garden Accessories'),
  G(/^ext[ée]rieur > cuisine en plein air > accessoires/, 'BBQ & Outdoor Cooking', 'BBQ accessories'),
  G(/^ext[ée]rieur > cuisine en plein air/, 'BBQ & Outdoor Cooking', 'BBQs'),
  G(/^ext[ée]rieur > piscines/, GF, 'Pools & Hot Tubs'),
  G(/^ext[ée]rieur > spas domestiques/, GF, 'Hot tubs & accessories'),
  G(/^ext[ée]rieur > chauffage ext[ée]rieur/, GF, 'Fire pits & heaters'),
  G(/^ext[ée]rieur > meubles et accessoires de jardin et terrasse > chaises/, GF, 'Chairs & benches'),
  G(/^ext[ée]rieur > meubles et accessoires de jardin et terrasse > tables/, GF, 'Tables'),
  G(/^ext[ée]rieur > meubles et accessoires de jardin|housses de chaise de patio/, GF, 'Furniture covers'),
  G(/^stockage et organisation > stockage ext[ée]rieur > structures d'ombrage|^portes et fen[êe]tres > auvents/, GF, 'Parasols, gazebos & shade'),
  G(/^stockage et organisation > stockage ext[ée]rieur/, GB, 'Garden storage'),
  G(/^bois et composites > cl[ôo]tures/, GB, 'Fencing & screening'),
  G(/^bois et composites > terrasses/, GB, 'Decking & landscaping'),
  G(/^plomberie > pompes [àa] eau/, 'Watering & Irrigation', 'Irrigation Systems'),
  // Home Gear World.
  H(/^appareils [ée]lectrom[ée]nagers > petits [ée]lectrom[ée]nagers de cuisine > mixeurs/, 'Home Appliances', 'Blender'),
  H(/^appareils [ée]lectrom[ée]nagers > petits [ée]lectrom[ée]nagers de cuisine/, 'Home Appliances', 'Small Appliances'),
  H(/^appareils [ée]lectrom[ée]nagers > artisanat et couture/, 'Home Decor', 'Craft & Sewing'),
  H(/^cuisine > vaisselle et bar > linge/, 'Kitchen & Dining', 'Table Linen'),
  H(/^cuisine > vaisselle et bar/, 'Kitchen & Dining', 'Tableware'),
  H(/^cuisine > ustensiles de cuisine/, 'Kitchen & Dining', 'Kitchen Utensil'),
  H(/^cuisine > rangement et organisation de cuisine > stockage des aliments/, 'Kitchen & Dining', 'Food Storage'),
  H(/^cuisine > rangement et organisation de cuisine/, 'Storage & Organisation', 'Storage Unit'),
  H(/^cuisine > distributeurs d'eau|^plomberie > filtres [àa] eau/, 'Kitchen & Dining', 'Water Filter'),
  H(/^appareils [ée]lectrom[ée]nagers > refroidisseurs de boissons/, 'Home Appliances', 'Refrigerator'),
  H(/^mobiliers > meubles de cuisine et de salle [àa] manger > chariots/, 'Storage & Organisation', 'Storage Unit'),
  H(/^mobiliers > mobilier pour bureau [àa] domicile > bureaux/, 'Home Office', 'Office Desk'),
  H(/^mobiliers > mobilier pour bureau [àa] domicile > chaises/, 'Home Office', 'Office Chair'),
  H(/^mobiliers > meubles de salon > supports et meubles tv/, 'Furniture', 'TV Unit'),
  H(/^mobiliers > meubles de salon > tables d'appoint/, 'Furniture', 'Side Table'),
  H(/^mobiliers > meubles de salon > (tables basses|table en acrylique)/, 'Furniture', 'Coffee Table'),
  H(/^mobiliers > meubles de salon > stockage des m[ée]dias/, 'Furniture', 'TV Unit'),
  H(/^mobiliers > meubles de salon > chaises/, 'Furniture', 'Armchair'),
  H(/^mobiliers > meubles de salon > armoires/, 'Furniture', 'Sideboard'),
  H(/^mobiliers > meubles de chambre [àa] coucher > lits/, 'Furniture', 'Bed Frame'),
  H(/^mobiliers > meubles de chambre [àa] coucher > commodes/, 'Furniture', 'Chest Of Drawers'),
  H(/^mobiliers > meubles de chambre [àa] coucher > bancs/, 'Furniture', 'Bench'),
  H(/^mobiliers > meubles de cuisine et de salle [àa] manger > chaises/, 'Furniture', 'Dining Chair'),
  H(/^mobiliers > meubles de cuisine et de salle [àa] manger > [îi]lots/, 'Storage & Organisation', 'Storage Unit'),
  H(/^mobiliers > mobilier de bar > casiers/, 'Storage & Organisation', 'Storage Rack'),
  H(/^mobiliers > mobilier de bar/, 'Furniture', 'Bar Stool'),
  H(/^mobiliers > meuble d'entr[ée]e/, 'Storage & Organisation', 'Coat Stand'),
  H(/^stockage et organisation > rangement de buanderie > plan de travail/, 'Storage & Organisation', 'Storage Unit'),
  H(/^stockage et organisation > rangement de buanderie/, 'Cleaning & Laundry', 'Laundry Basket'),
  H(/^stockage et organisation > rayonnages/, 'Storage & Organisation', 'Shelving Unit'),
  H(/^stockage et organisation > organiseurs de placard > porte-v[êe]tements/, 'Storage & Organisation', 'Clothes Rail'),
  H(/^stockage et organisation > (organiseurs de placard|rangement pour artisanat)/, 'Storage & Organisation', 'Storage Unit'),
  H(/^stockage et organisation > conteneurs de stockage|cartes grad[ée]es/, 'Storage & Organisation', 'Storage Box'),
  H(/^stockage et organisation > rangement et organisation de bureau/, 'Home Office', 'Stationery'),
  H(/^d[ée]coration int[ée]rieure > literie/, 'Furniture', 'Mattress'),
  H(/^d[ée]coration int[ée]rieure > d[ée]coration murale/, 'Home Decor', 'Wall Art'),
  H(/^chauffage > ventilation et refroidissement > purificateurs/, 'Home Appliances', 'Air Purifier'),
  H(/^chauffage > ventilation et refroidissement > d[ée]shumidificateurs/, 'Home Appliances', 'Dehumidifier'),
  H(/^nettoyage > outils de nettoyage/, 'Cleaning & Laundry', 'Cleaning Brush'),
  H(/^d[ée]coration int[ée]rieure > plantes artificielles/, 'Home Decor', 'Artificial Plants'),
  H(/^d[ée]coration int[ée]rieure > accents de maison > vases/, 'Home Decor', 'Vase'),
  H(/^rev[êe]tements de sol > tapis/, 'Home Decor', 'Rug'),
  H(/^bain > robinetterie de salle de bain > pommeaux/, 'Bedding & Bath', 'Shower'),
  H(/^bain > robinetterie/, 'Bedding & Bath', 'Tap'),
  H(/^bain > miroirs/, 'Home Decor', 'Mirror'),
  H(/^bain/, 'Bedding & Bath', 'Bathroom Accessories'),
  H(/^chauffage > ventilation et refroidissement > chauffages/, 'Home Appliances', 'Heater'),
  H(/^chauffage > ventilation et refroidissement > ventilateurs/, 'Home Appliances', 'Fan'),
  H(/^chauffage > ventilation et refroidissement > climatiseurs/, 'Home Appliances', 'Air Conditioner'),
  H(/^chauffage > ventilation et refroidissement > chemin[ée]es/, 'Home Decor', 'Fireplaces'),
  H(/^stockage et organisation > fournitures de bureau/, 'Home Office', 'Stationery'),
  H(/^stockage et organisation > rangement des chaussures/, 'Storage & Organisation', 'Shoe Rack'),
];

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /\b(carte cadeau|garantie|assurance)\b/i.test(n)) return { reject: 'gift card or service' };
  const path = String(feedCategory || '').toLowerCase().replace(/\s*>\s*/g, ' > ').trim();
  for (const [re, site, cat, sub] of PLACES) {
    if (!re.test(path)) continue;
    if (!site) return { reject: sub };
    return { site, siteCategory: cat, subcategory: sub, name: n };
  }
  return { reject: 'no place for this folder on these sites' };
}
