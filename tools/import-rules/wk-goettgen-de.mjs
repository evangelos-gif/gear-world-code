// goettgen.de (Awin advertiser 17453, feed 107982, «goettgen.de - Das grosse Schmuck und Uhrenportal», euros) on Women's
// Gear World (wave K2, chat 3, 18 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for Germany, Austria and the other
// countries of the list). Feed of 18 Dec 2026: 8,743 rows, all in stock, a German jewellery shop (SIGO, Dirndl Funkeln,
// Goettgen) with German names and no folders: «Damen Ring 925 Sterling Silber …», «Anhänger …», «Ohrstecker …»,
// «Creolen …», «Collier …», «Armband …». The name places each row in WGW's own jewellery groups (rings, necklaces with
// pendants and chains, earrings, bracelets); brooches, charms and sets go to «Jewellery». Men's rings («Herren Ring»),
// children's jewellery («Kinder …»), partner rings (sold one at a time, a pair on the page), cufflinks, clasps and
// spare stones stay out. Shown only in Germany, in German (sites/_shared/wave-k.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const J = "Women's Jewellery";
const S = legacyB({
  key: 'wk-goettgen-de', advertiserId: 17453, retailer: 'Goettgen DE', site: 'wgw', language: 'de',
  hosts: ['goettgen.de'], minPrice: 20, maxPrice: 5000, maxPerSubcategory: 3000,
  folder: false,
  not: [
    [WORD(['herren', 'kinder', 'mädchen', 'jungen', 'taufring', 'partner', 'partnerringe', 'trauringe', 'eheringe', 'manschettenknöpfe']), 'men\'s, children\'s or partner ring (WGW lists women\'s jewellery)'],
    [END(['schließe', 'schliesse', 'kettenschließe', 'kettenverschluss', 'wechselstein', 'wechselaufsatz', 'einhänger', 'magnet-schließe']), 'a clasp, spare stone or part (not a piece of jewellery)']
  ],
  places: [
    // Earrings first: «Ohrringe» ends with «ringe».
    [J, 'Earrings', END(['ohrstecker', 'ohrringe', 'ohrring', 'creolen', 'halbcreolen', 'ohrhänger', 'ohrclips', 'boutons', 'pousetten'])],
    [J, 'Rings', END(['ring', 'ringe', 'memory-ring', 'zweifingerring', 'siegelring', 'solitärring'])],
    [J, 'Bracelets', END(['armband', 'armreif', 'armspange', 'fußkette', 'fußkettchen', 'armkette'])],
    [J, 'Necklaces', END(['anhänger', 'collier', 'kette', 'halskette', 'halsreif', 'medaillon', 'ankerkette', 'panzerkette', 'venezianerkette', 'schlangenkette', 'kugelkette', 'bauchkette'])],
    [J, 'Jewellery', END(['brosche', 'charm', 'schmuck-set', 'haarnadel', 'trachtenschmuck'])]
  ]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const rowInfo = S.rowInfo;
export function classify(args) {
  const c = S.classify(args);
  return c.reject ? c : { site: c.site, siteCategory: c.siteCategory, subcategory: c.subcategory, name: c.name };
}
