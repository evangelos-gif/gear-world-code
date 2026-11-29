// Priority B of the sheet «Λείπουν 28-11» on the older sites (CGW GGW HGW KGW MGW; the WGW lines wait for chat 4, L193):
// the shops whose feeds are in German, Dutch, French, Spanish or Polish, or in English for countries outside the UK
// (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β»; chat 3, 29 Nov 2026, lessons L248). The shared part of the rules
// files tools/import-rules/wb-*.mjs: one file per shop, its retailer name exactly the name of its delivery line in
// sites/_shared/wave-c.js (WAVE_C_B), which shows the shop only in its countries and, for a feed in another language, only
// where that language is spoken (L165). Feeds read on 29 Nov 2026 (downloads of 28-29 Nov).
//
// Each of these shops sells one narrow kind of product (watches, shoes, puzzles, paints, gabions, mattresses ...), so the
// shop's own word list says where each product goes (o.places, [category, subcategory, words, when?]). The words are read
// on the parts of the card name (its head first), then on the shop's folders (the deepest first), then, where o.description
// says so, on the feed's description (a Dutch shoe shop names only the brand and model; its text says "sneaker"). A place
// found only in a folder or in the description is listed under CHECK (doubt). A Dutch shop then falls back to the bol.com
// word lists of its site (lib/bol-nl.mjs placeBol), a home shop to lib/home-eu.mjs. What nothing places is left out ("not
// sure where it goes"), unless the shop sells one kind of product only (o.fallback, listed under CHECK).
// The categories are the site's own (sites/<site>/site.config.js); the subcategories are the site's own where it has one
// (L56, L243), else a new one in its style, listed under ΠΡΟΣΟΧΗ in the dry run.
import { join } from 'node:path';
import { clean } from './wave3-legacy.mjs';
import { noSale, SERVICE, rulesOf, shopOf, hgwPlace } from './wave-a.mjs';
import { daisyconPageField } from './daisycon-home.mjs';
import { pageKey } from './daisycon-shop.mjs';
import { placeBol } from './bol-nl.mjs';
import { homePlaceEu } from './home-eu.mjs';

export { shopOf };

// A word that ends with one of these (Dutch and German compounds: "Herenschoenen" are shoes, "Kinderpullover" a jumper).
export const END = list => new RegExp(`(?:^|[^\\p{L}\\d])[\\p{L}\\d-]*?(?:${list.join('|')})(?=$|[^\\p{L}\\d])`, 'iu');
// A whole word.
export const WORD = list => new RegExp(`(?<![\\p{L}\\d])(?:${list.join('|')})(?![\\p{L}\\d])`, 'iu');
// A word that starts with one of these (French, Spanish, Polish endings: "colchón", "colchones"; "spodnie", "spodenki").
export const BEGIN = list => new RegExp(`(?<![\\p{L}\\d])(?:${list.join('|')})`, 'iu');

// Never on a card, whatever the shop (a puzzle called "Pussy Power", L107 spirit).
export const EXPLICIT = WORD(['pussy', 'sex', 'sexy', 'erotik', 'erotisch', 'erotique', 'erótico', 'porn', 'porno\\p{L}*', 'nsfw', 'fetisch', 'fetish', 'bdsm']);
// Vouchers and services in the languages of B.
const VOUCHER = BEGIN(['gutschein', 'geschenkgutschein', 'cadeaubon', 'cadeaukaart', 'carte cadeau', 'carte-cadeau', "bon d'achat", 'tarjeta regalo',
  'karta podarunkowa', 'bon podarunkowy', 'geschenkkarte', 'giftcard', 'gift card', 'versandkosten', 'verzendkosten', 'montageservice', 'aufbauservice']);

export const SITE_NAME = { cgw: 'Construction Gear World', ggw: 'Garden Gear World', hgw: 'Home Gear World', kgw: "Kids' Gear World", mgw: "Men's Gear World", wgw: "Women's Gear World" };

// The parts of a card name, its head first, then the whole name: "Brand – Cosy & warm – Jumper for boys" gives
// "Brand", "Cosy & warm", "Jumper for boys", and the whole.
export function nameParts(n) {
  const s = String(n || '').trim();
  const parts = s.split(/\s*\|\s*|\s+[-–—]\s+|,\s+/).map(x => x.trim()).filter(Boolean);
  return [...new Set([...parts, s])].filter(Boolean);
}
// The shop's folders, the deepest first ("A|B|C > C" gives "C", "B", "A").
export function folderParts(f) {
  return [...new Set(String(f || '').split(/\s*[>|]\s*/).map(x => x.trim()).filter(Boolean).reverse())];
}

// The rules of one shop: { RULES, displayName, classify, rowInfo, field?, productKey?, feedFiles? }.
// o.key, o.advertiserId, o.retailer (letters, digits, space, dot, dash: tools/legacy-import.ps1), o.site, o.language;
// o.network 'daisycon' with o.shopUrl (the shop's address: Daisycon's link gives only the page path, lessons L145), or an
// Awin shop with o.hosts; o.file (a feed file other than the network's default name: Dr. Martens DE and NL of one
// programme); o.currency (EUR), o.minPrice, o.maxPrice, o.maxPerSubcategory, o.maxPerSubcategoryIn;
// o.cut (patterns cut from the name: sizes, the shop's tail), o.name(n) (the card name, after the cuts);
// o.gender 'male': Daisycon's "gender_target" female is left out (Women's Gear World's lines wait, L193);
// o.lead(n) (a text read before the name's parts: its first word);
// o.not [[words, reason]] on the feed name and folders (or a function of them); o.notUrl [[pattern, reason]] on the page; o.urlPlaces [[pattern, category, subcategory]] on the page (its folder); o.places; o.folderFirst (the shop's folders before the name);
// o.description (read the description too); o.pathPlaces [[pattern, category, subcategory, when?]] on the whole folder path
// first, o.pathOnly (the reason when none matches: only those folders); o.bol (Dutch: lib/bol-nl.mjs of the site);
// o.english (an English HGW shop: lib/wave-a.mjs hgwPlace); o.home (lib/home-eu.mjs, HGW);
// o.fallback [category, subcategory] for a one-kind shop; o.brand (the brand the card shows).
export function legacyB(o) {
  const daisy = o.network === 'daisycon';
  const hosts = daisy ? [new URL(o.shopUrl).host.replace(/^www\./, ''), ...(o.hosts || [])] : o.hosts;
  const RULES = rulesOf({ currency: 'EUR', ...o, sites: [o.site], shop: shopOf(...hosts), ...(daisy ? { network: 'daisycon', joinSameNameAcrossFeeds: true } : {}) });
  const displayName = name => {
    let n = noSale(clean(name));
    for (const re of [].concat(o.cut || [])) n = n.replace(re, ' ');
    n = n.replace(/\s{2,}/g, ' ').trim();
    if (o.name) n = o.name(n);
    return String(n || '').replace(/\s{2,}/g, ' ').replace(/^[\s,;:|–—-]+|[\s,;:|–—-]+$/g, '').trim();
  };
  const place = (siteCategory, subcategory, name, doubt) => ({ site: o.site, siteCategory, subcategory, name, ...(doubt ? { doubt: true } : {}) });
  function classify({ name, feedCategory = '', info = null, url = '' }) {
    const n = displayName(name);
    if (!n) return { reject: 'no name' };
    const raw = clean(name);
    const folder = clean(feedCategory);
    const all = `${raw} | ${folder}`;
    if (SERVICE.test(raw) || VOUCHER.test(all)) return { reject: 'gift card, voucher or service' };
    if (EXPLICIT.test(all)) return { reject: 'explicit words (never on a card)' };
    const gender = String((info && info.gender) || '').trim().toLowerCase();
    if (o.gender === 'male' && gender === 'female') return { reject: `a women's product (only ${SITE_NAME[o.site]} has a line for this shop)` };
    for (const [re, why] of o.notUrl || []) if (re.test(String(url || ''))) return { reject: why };
    for (const [re, why] of o.not || []) if (typeof re === 'function' ? re(all, raw) : re.test(all)) return { reject: why };
    for (const [re, cat, sub] of o.urlPlaces || []) if (re.test(String(url || ''))) return place(cat, sub, n, false);
    const desc = o.description ? clean((info && info.description) || '') : '';
    const names = [...(o.lead ? [o.lead(n)] : []), ...nameParts(n)];
    const folders = o.folder === false ? [] : folderParts(folder);
    const texts = o.folderFirst ? [...folders.map(t => [t, false]), ...names.map(t => [t, true])]
      : [...names.map(t => [t, false]), ...folders.map(t => [t, true])];
    if (desc) texts.push([desc, true]);
    const whole = `${all} ${desc}`;
    const ok = when => !when || (typeof when === 'function' ? when(whole, n) : when.test(whole));
    for (const [re, cat, sub, when] of o.pathPlaces || []) if (re.test(folder) && ok(when)) return place(cat, sub, n, false);
    if (o.pathOnly) return { reject: o.pathOnly };
    for (const [text, doubt] of texts) {
      for (const [cat, sub, re, when] of o.places || []) {
        if (re.test(text) && ok(when)) return place(cat, sub, n, doubt);
      }
    }
    if (o.bol) {
      const p = placeBol(o.site, { name: n, gpc: folder });
      if (!p.reject) return place(p.cat, p.sub, n, p.doubt);
    }
    if (o.english) {
      const p = hgwPlace(n, folder);
      if (!p.reject) return place(p.siteCategory, p.subcategory, n, p.doubt);
      if (/spare part|gift card|garden/.test(p.reject)) return { reject: p.reject };
    }
    if (o.home) {
      const p = homePlaceEu({ name: n, feedCategory: folder, lang: o.language });
      if (!p.reject) return place(p.siteCategory, p.subcategory, n, p.doubt);
    }
    if (o.fallback) return place(o.fallback[0], o.fallback[1], n, true);
    return { reject: o.unplacedWhy || `not sure where it goes on ${SITE_NAME[o.site]} (left out)` };
  }
  // Daisycon's "gender_target" and the description go to the rules through rowInfo (they are not stored on the site).
  const rowInfo = get => ({ gender: get('dc_gender'), description: String(get('description') || '').slice(0, 600) });
  const out = { RULES, displayName, classify, rowInfo };
  if (daisy) {
    out.field = daisyconPageField(o.shopUrl, o.advertiserId);
    out.productKey = pageKey;
  }
  if (o.file) out.feedFiles = archive => [join(archive, o.file)];
  // o.brand: the brand as the site shows it, when the feed writes it oddly ("Dr. martens").
  if (o.brand) out.displayBrand = () => o.brand;
  return out;
}

// ------------------------------------------------------------------------------------------------ shared word lists
// Kids' Gear World: what a children's shop sells, in German, Dutch, Polish and French. KGW's groups are broad (lib/bol-nl.mjs
// SITE_NAMES): its clothes are "Clothing" (socks and nightwear have their own), its toys have named groups.
export const KC = 'Clothing', KT = 'Toys & Games', KB = 'Baby & Toddler', KS = 'Shoes', KA = 'Accessories', KH = 'Bedroom & Home';
export const KIDS = {
  de: [
    [KS, 'Shoes', END(['schuhe', 'schuh', 'sandalen', 'sandale', 'sneaker', 'sneakers', 'stiefel', 'stiefeletten', 'hausschuhe', 'krabbelschuhe', 'barfußschuhe', 'gummistiefel', 'boots'])],
    [KC, 'Socks', END(['socken', 'söckchen', 'strumpfhose', 'strumpfhosen', 'stoppersocken'])],
    [KC, 'Nightwear & Loungewear', END(['schlafanzug', 'schlafanzüge', 'pyjama', 'pyjamas', 'nachthemd', 'bademantel', 'schlafsack'])],
    [KB, 'Baby & Toddler', END(['lätzchen', 'schnuller', 'beißring', 'babyflasche', 'wickeltasche', 'wickelauflage', 'spucktuch', 'pucksack', 'babydecke', 'krabbeldecke',
      'babyschale', 'babytrage', 'tragetuch', 'stillkissen'])],
    [KT, 'Jigsaw Puzzles', END(['puzzle', 'puzzles', 'steckpuzzle'])],
    [KT, 'Board Games', END(['brettspiel', 'familienspiel', 'gesellschaftsspiel', 'kartenspiel', 'würfelspiel', 'memory'])],
    [KT, 'Construction Set Toys', END(['bausteine', 'bauklötze', 'baukasten', 'bauset', 'magnetbausteine', 'stapelturm', 'stapelspiel', 'stapelblöcke'])],
    [KT, 'Stuffed Animals & Cuddly Toys', END(['kuscheltier', 'kuscheltiere', 'plüschtier', 'plüschtiere', 'stofftier', 'schmusetuch'])],
    [KT, 'Toy Cars', END(['spielzeugauto', 'spielzeug-lkw', 'spielzeugautos', 'rennauto', 'rennbahn', 'murmelbahn', 'kugelbahn', 'zug', 'eisenbahn'])],
    [KC, 'Clothing', END(['pullover', 'pulli', 'strickjacke', 'jacke', 'jacken', 'mantel', 'weste', 'hose', 'hosen', 'leggings', 'jeans', 'shorts', 'kleid', 'kleider',
      'rock', 'shirt', 'shirts', 't-shirt', 'bluse', 'hemd', 'body', 'bodys', 'strampler', 'overall', 'jumpsuit', 'sommer-set', 'kleidungsset', 'bekleidungsset', 'babyset', 'anzug', 'badeanzug', 'badehose',
      'badeset', 'bikini', 'mütze', 'mützen', 'schal', 'handschuhe', 'fäustlinge', 'hoodie', 'sweatshirt', 'kostüm', 'tunika', 'latzhose', 'schneeanzug', 'regenjacke',
      'cardigan', 'top', 'tops', 'kleidung', 'trainingsanzug', 'zweiteiler', 'dreiteiler', 'outfit', 'hut', 'sonnenhut', 'fischerhut', 'bucket hat', 'regenponcho', 'poncho'])],
    [KT, 'Toys & Games', END(['spielzeug', 'spiel', 'spiele', 'badespielzeug', 'holzspielzeug', 'lernspielzeug', 'montessori', 'spielset', 'spielküche', 'puppe',
      'puppen', 'puppenhaus', 'figuren', 'bastelset', 'malset', 'knete', 'seifenblasen', 'kreisel', 'rassel', 'spieluhr', 'activity', 'lernuhr', 'zauberstab', 'leuchtstab'])]
  ],
  nl: [
    [KS, 'Shoes', END(['schoenen', 'schoen', 'sandalen', 'sandaal', 'sneakers', 'sneaker', 'laarzen', 'laarsjes', 'pantoffels', 'slofjes', 'babyschoentjes', 'schoentjes',
      'regenlaarzen', 'boots', 'sloffen', 'slofjes'])],
    [KC, 'Socks', END(['sokken', 'sokjes', 'maillot', 'maillots', 'kousen', 'antislipsokken'])],
    [KC, 'Nightwear & Loungewear', END(['pyjama', "pyjama's", 'nachthemd', 'nachtjapon', 'badjas', 'slaapzak', 'onesie'])],
    [KB, 'Baby & Toddler', END(['slabbetje', 'slabbetjes', 'speen', 'spenen', 'bijtring', 'zuigfles', 'luiertas', 'verschoonkussen', 'hydrofiele doek', 'inbakerdoek',
      'babydeken', 'speelkleed', 'draagzak', 'draagdoek', 'voedingskussen', 'babynestje'])],
    [KT, 'Jigsaw Puzzles', END(['puzzel', 'puzzels', 'puzzelspel', 'legpuzzel', 'vormenpuzzel'])],
    [KT, 'Board Games', END(['bordspel', 'familiespel', 'gezelschapsspel', 'kaartspel', 'dobbelspel', 'memory', 'denkspel', 'sorteerspel'])],
    [KT, 'Construction Set Toys', END(['bouwblokken', 'bouwstenen', 'blokken', 'bouwset', 'magnetische tegels', 'stapelblokken', 'stapeltoren', 'knikkerbaan'])],
    [KT, 'Stuffed Animals & Cuddly Toys', END(['knuffel', 'knuffels', 'knuffeldier', 'pluche', 'knuffeldoek'])],
    [KT, 'Toy Cars', END(['speelgoedauto', 'speelgoedauto\'s', 'raceauto', 'racebaan', 'trein', 'treinset', 'vrachtwagen'])],
    [KC, 'Clothing', END(['trui', 'truien', 'vest', 'vestje', 'jas', 'jasje', 'jassen', 'jack', 'broek', 'broekje', 'legging', 'jeans', 'short', 'shorts', 'jurk',
      'jurkje', 'rok', 'rokje', 'shirt', 'shirtje', 't-shirt', 'blouse', 'romper', 'rompertje', 'boxpakje', 'jumpsuit', 'zomerset', 'kledingset', 'babyset', 'pak', 'pakje',
      'badpak', 'zwembroek', 'zwempak', 'bikini', 'muts', 'mutsje', 'sjaal', 'handschoenen', 'wanten', 'hoodie', 'sweater', 'kostuum', 'tuinbroek', 'skipak',
      'regenjas', 'cardigan', 'top', 'kleding', 'joggingpak', 'trainingspak', 'kersttrui', 'kersttruien', 'kledingsetje', 'broekjes', 'jurkjes', 'oefenbroekjes', 'outfit', 'kinderoutfit', 'hoed', 'hoedje', 'zonnehoed', 'bucket hat', 'poncho'])],
    [KT, 'Toys & Games', END(['speelgoed', 'spel', 'spellen', 'badspeelgoed', 'houten speelgoed', 'montessori', 'speelset', 'speelkeuken', 'pop', 'poppen', 'poppenhuis',
      'figuren', 'knutselset', 'kleurset', 'klei', 'bellenblaas', 'tol', 'rammelaar', 'muziekdoos', 'activiteitenbord', 'toverstaf', 'lichtstaaf', 'speelklok'])]
  ],
  pl: [
    [KS, 'Shoes', BEGIN(['buty', 'butki', 'buciki', 'sandał', 'sandałki', 'trampki', 'kozaki', 'kalosze', 'kapcie', 'tenisówki', 'sneakersy', 'obuwie', 'botki'])],
    [KC, 'Socks', BEGIN(['skarpet', 'skarpetki', 'rajstop'])],
    [KC, 'Nightwear & Loungewear', BEGIN(['piżam', 'pidżam', 'koszula nocna', 'szlafrok', 'śpiwor'])],
    [KB, 'Baby & Toddler', BEGIN(['śliniak', 'smoczek', 'gryzak', 'butelka dla', 'torba do przewijania', 'przewijak', 'kocyk', 'mata do zabawy', 'nosidło', 'chusta do noszenia',
      'poduszka do karmienia', 'otulacz'])],
    [KT, 'Jigsaw Puzzles', BEGIN(['puzzle', 'układank'])],
    [KT, 'Board Games', BEGIN(['gra planszowa', 'gra rodzinna', 'gra karciana', 'gra logiczna', 'gra spiralna', 'gra edukacyjna', 'gra zręcznościowa', 'memory', 'gra '])],
    [KT, 'Construction Set Toys', BEGIN(['klocki', 'klocków', 'zestaw konstrukcyjny', 'płytki magnetyczne', 'wieża do układania', 'tor kulkowy'])],
    [KT, 'Stuffed Animals & Cuddly Toys', BEGIN(['pluszak', 'pluszow', 'przytulank', 'maskotk'])],
    [KT, 'Toy Cars', BEGIN(['samochodzik', 'samochód zabawk', 'auto zabawk', 'pojazd', 'tor wyścigowy', 'ciężarówk', 'pociąg', 'kolejk'])],
    [KC, 'Clothing', BEGIN(['sweter', 'sweterek', 'bluz', 'kurt', 'płaszcz', 'kamizel', 'spodni', 'spodenk', 'legginsy', 'jeansy', 'szort', 'sukien', 'spódnic',
      'koszul', 't-shirt', 'bluzk', 'body', 'śpioch', 'pajac', 'kombinezon', 'zestaw ubran', 'komplet ubran', 'strój', 'kostium', 'kąpielówki', 'czapk', 'czapeczk', 'szalik',
      'rękawiczki', 'rękawice', 'odzież', 'ubran', 'kardigan', 'top', 'dres', 'ogrodniczki', 'tunik', 'kapelusz', 'ponczo', 'outfit', 'strój'])],
    [KT, 'Toys & Games', BEGIN(['zabawk', 'zabawa', 'montessori', 'lalk', 'domek dla lalek', 'figurk', 'zestaw kreatywny', 'plastelin', 'bańki mydlane', 'grzechotk',
      'pozytywk', 'tablica manipulacyjna', 'różdżk', 'zegar edukacyjny', 'kuchnia dla dzieci'])]
  ],
  fr: [
    [KS, 'Shoes', BEGIN(['chaussure', 'chaussons', 'sandale', 'baskets', 'bottes', 'bottines', 'chaussures'])],
    [KC, 'Socks', BEGIN(['chaussette', 'collant', 'mi-bas'])],
    [KC, 'Nightwear & Loungewear', BEGIN(['pyjama', 'chemise de nuit', 'peignoir', 'gigoteuse', "nid d'ange", 'dors-bien', 'grenouillère'])],
    [KC, 'Clothing', BEGIN(['pull', 'gilet', 'cardigan', 'veste', 'manteau', 'blouson', 'doudoune', 'parka', 'ciré', 'imperméable', 'pantalon', 'legging', 'jean',
      'short', 'bermuda', 'robe', 'jupe', 'tee-shirt', 't-shirt', 'tee shirt', 'débardeur', 'blouse', 'chemise', 'polo', 'sweat', 'body', 'bodies', 'combinaison',
      'combishort', 'salopette', 'ensemble', 'maillot de bain', 'maillot', 'bonnet', 'chapeau', 'bob', 'casquette', 'écharpe', 'snood', 'gants', 'moufles',
      'culotte', 'slip', 'boxer', 'caleçon', 'brassière', 'bandeau', 'haut', 'top', 'cape', 'poncho', 'kimono', 'tunique', 'bloomer', 'barboteuse', 'sous-vêtement'])],
    [KT, 'Jigsaw Puzzles', BEGIN(['puzzle'])],
    [KT, 'Toys & Games', BEGIN(['jouet', 'peluche', 'doudou', 'jeu'])]
  ]
};
// The size and colour tail of a variant name: "… Braun / 80 (12-18 Monate) | Pädagogisches Holzspielzeug" -> "…".
export const VARIANT_TAIL = /\s+\/\s+.*$|\s+\|\s+.*$/u;
// Colour words at the end of a name (the shop's variants of one page): one card per page, its name without a colour.
export const COLOURS = {
  de: ['blau', 'rosa', 'grün', 'weiß', 'weiss', 'rot', 'gelb', 'schwarz', 'braun', 'grau', 'beige', 'orange', 'lila', 'khaki', 'kaki', 'aprikose', 'hellblau',
    'marineblau', 'dunkelblau', 'violett', 'creme', 'pink', 'türkis', 'mint', 'hellgrün', 'dunkelgrün', 'hellgrau', 'dunkelgrau', 'bunt', 'mehrfarbig', 'silber', 'gold'],
  nl: ['roze', 'blauw', 'groen', 'wit', 'geel', 'zwart', 'bruin', 'grijs', 'rood', 'beige', 'oranje', 'paars', 'khaki', 'kaki', 'lichtblauw', 'abrikoos', 'lichtgroen',
    'marineblauw', 'donkerblauw', 'creme', 'crème', 'roze', 'turquoise', 'mint', 'donkergroen', 'lichtgrijs', 'donkergrijs', 'multicolor', 'zilver', 'goud', 'ecru'],
  pl: ['niebieski', 'różowy', 'zielony', 'biały', 'czerwony', 'żółty', 'czarny', 'brązowy', 'szary', 'beżowy', 'pomarańczowy', 'fioletowy', 'granatowy', 'kremowy'],
  fr: ['bleu', 'rose', 'vert', 'blanc', 'rouge', 'jaune', 'noir', 'marron', 'gris', 'beige', 'orange', 'violet', 'marine']
};
export function noColourTail(n, lang) {
  const list = COLOURS[lang] || [];
  if (!list.length) return n;
  const re = new RegExp(`(?:\\s+(?:${list.join('|')})(?:\\s*[-/&]\\s*[\\p{L} ]{2,20})?)+$`, 'iu');
  const out = String(n).replace(re, '').trim();
  return out.length >= 6 ? out : n;
}

// The three children's shops of one Shopify group on Daisycon (Mein kleines Baby DE, Mijn Hummeltje NL, Moj-Maly-Slodziak
// PL; feeds of 28-29 Nov 2026, about 2,200 pages each): every row is in the folder "educational toys", so only the name
// says what it is ("TinyTrend – Cool & bequem – Pullover für Jungen & Mädchen Braun / 80 (12-18 Monate) | Pädagogisches
// Holzspielzeug"). One card per shop page (its sizes and colours are rows of it), named "<brand> – <product>" without the
// size, colour and the shop's tail. Matching jumpers "for the whole family" (adult sizes) are left out: Kids' Gear World
// lists children's products only. A product no word places is a toy of the shop's folder (Toys & Games, listed under CHECK).
const FAMILY = {
  de: WORD(['familie', 'familien', 'eltern', 'mama', 'papa', 'erwachsene', 'damen', 'herren', 'partnerlook']),
  nl: WORD(['gezin', 'familie', 'ouders', 'mama', 'papa', 'volwassenen', 'dames', 'heren']),
  pl: BEGIN(['rodzin', 'dla mamy', 'dla taty', 'dorosł', 'damsk', 'męsk'])
};
// The shop's own tails on a name: a price ("- €64.95"), "almost sold out", a free gift ("(2+1 GRATIS)", "inklusive
// GRATIS-Marker"), a size with the age ("32 (6.5–7 Jahre"). A card shows none of them (L107: only real prices, on the card).
const SHOP_TAILS = [
  /\s*[-–]?\s*(?:€\s?\d+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?\s?(?:€|zł|pln))(?=\s|$|[-–|]).*$/iu,
  /\s*[-–]?\s*(?:fast ausverkauft|bijna uitverkocht|prawie wyprzedan\p{L}*|bald ausverkauft)\b.*$/iu,
  /\s*\((?:inkl\.?|inklusive|incl\.?|inclusief|w zestawie|z)?\s*\d?\s*\+?\s*\d?\s*gratis[^)]*\)/iu,
  /\s*\(?\b\d\s*\+\s*\d\s*gratis\b\)?/iu, /\s*\+\s*gratis\b.*$/iu, /\s*\bgratis\b\s*$/iu,
  /\s+\d{1,3}(?:[.,/–-]\d{1,3})?\s*\((?:[^)]*?)(?:jahr|monat|jaar|maand|lat|mies|ans|mois)\p{L}*\)?\s*$/iu
];
const GAME = /spiel|speel|zabaw|\bgra\b|puzzle|puzzel|bordspel|kaartspel/iu;
export function kidsShopGroup(o) {
  const lang = o.language;
  const cardName = n => {
    const parts = String(n).replace(/[™®]/g, '').split(/\s+[–—-]\s+/).map(s => s.trim()).filter(Boolean);
    const short = parts.length >= 3 ? `${parts[0]} – ${parts.slice(2).join(' – ')}` : parts.join(' – ');
    return noColourTail(short, lang);
  };
  return legacyB({
    network: 'daisycon', site: 'kgw', minPrice: lang === 'pl' ? 15 : 4, maxPrice: lang === 'pl' ? 2000 : 400, maxPerSubcategory: 400, ...o,
    cut: [VARIANT_TAIL, ...SHOP_TAILS],
    name: cardName,
    not: [[(all, raw) => FAMILY[lang].test(raw) && !GAME.test(raw.replace(VARIANT_TAIL, '')), 'matching clothes for the whole family or the parents (adult sizes, not a children\'s product)'], ...(o.not || [])],
    places: KIDS[lang],
    folder: false,
    fallback: [KT, 'Educational Toys']
  });
}

// Puzzle shops (Puzzle DE/FR/BE, Go Puzzle DE/FR on Daisycon): "Ravensburger Puzzle Neuschwanstein - 1000 Teile". Kids'
// Gear World keeps the puzzles a child can do or a family does together, up to 1,000 pieces: under 500 pieces "Jigsaw
// Puzzles" (KGW's own group), 500 to 1,000 "Family Puzzles"; bigger ones (1,500 to 40,000 pieces) are adult hobby puzzles
// and stay out, as do accessories (puzzle mats, glue, frames). The card keeps the brand and the title, without the brand's
// slogan ("Castorland, les puzzles polonais à petits prix").
const PIECES = /(\d[\d.\s]{0,6})\s*(?:bis|à|a|-|–)?\s*(\d[\d.\s]{0,6})?\s*(?:teile|pièces|pieces|stukjes|stuks|pcs)\b/iu;
export function piecesOf(name) {
  const m = PIECES.exec(String(name || ''));
  if (!m) return null;
  const a = Number(String(m[1]).replace(/[.\s]/g, ''));
  const b = m[2] ? Number(String(m[2]).replace(/[.\s]/g, '')) : a;
  return Number.isFinite(b) && b > 0 ? Math.max(a, b) : null;
}
const PUZZLE_EXTRA = WORD(['puzzlematte', 'puzzlemappe', 'puzzlekleber', 'puzzle-kleber', 'puzzlerahmen', 'puzzleteppich', 'tapis de puzzle', 'tapis puzzle',
  'colle pour puzzle', 'colle à puzzle', 'colle puzzle', 'cadre pour puzzle', 'puzzlemat', 'puzzellijm', 'puzzle board', 'puzzleboard', 'sortierschalen',
  'puzzle roll-up', 'roll-up', 'accessoires', 'zubehör']);
export function puzzleShop(o) {
  const S = legacyB({
    network: 'daisycon', site: 'kgw', minPrice: 3, maxPrice: 300, maxPerSubcategory: 400, ...o,
    // The brand's slogan before "Puzzle": "Castorland, les puzzles polonais à petits prix Puzzle ..." -> "Castorland Puzzle ...".
    cut: [/,\s+(?:le|la|les|der|die|das|el|the)\s[^,]{3,60}?(?=\s+puzzle\b)/iu],
    name: n => n.replace(/\b(puzzle)\s+\1\b/giu, 'Puzzle'),
    not: [[PUZZLE_EXTRA, 'a puzzle accessory (mat, glue, frame), not a puzzle']],
    places: [[KT, 'Jigsaw Puzzles', /\p{L}/u]],
    folder: false
  });
  // The feed's brand carries the shop's slogan too ("Ravensburger, le leader européen du puzzle"): the brand only.
  const displayBrand = b => String(b || '').split(/,\s+/)[0].trim();
  const classify = args => {
    const c = S.classify(args);
    if (c.reject) return c;
    const p = piecesOf(args.name);
    if (p && p > 1000) return { reject: `an adult hobby puzzle of more than 1,000 pieces (Kids' Gear World keeps up to 1,000)` };
    if (!p) return { ...c, subcategory: 'Family Puzzles', doubt: true };
    return { ...c, subcategory: p >= 500 ? 'Family Puzzles' : 'Jigsaw Puzzles' };
  };
  return { ...S, displayBrand, classify };
}
