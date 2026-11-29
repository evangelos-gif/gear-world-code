// Import rules for Decoprof NL (Daisycon programme 21797 "Decoprof", decoprof.nl, euros) on Home Gear World — Priority B of
// «Λείπουν 28-11» (row 189), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 10,484 rows of a Dutch paint and
// wallpaper shop with Dutch names and Google's Dutch folders ("Huis en tuin|Decoratie|Behang", "Bouwmaterialen|...|Verf",
// "...|Lak en verf", "...|Beits", "...|Grondverf"). Home Gear World lists its wallpaper and its wall, wood and floor paints
// (Home Decor, new groups "Wallpaper" and "Paint", L56). Samples ("Proefstaal", "Testpotje", "A5 Formaat"), brushes,
// sandpaper, sealants, fillers, cleaners, work clothes and car paint stay out (DIY supplies, not home products). Shown
// only in the Netherlands, in Dutch (sites/_shared/wave-c.js).
import { legacyB, END, WORD } from './lib/wave-b.mjs';

const HD = 'Home Decor';
const S = legacyB({
  key: 'wb-decoprof-nl', network: 'daisycon', advertiserId: 21797, retailer: 'Decoprof NL', site: 'hgw', language: 'nl',
  shopUrl: 'https://www.decoprof.nl/', minPrice: 5, maxPrice: 1500, maxPerSubcategory: 400,
  not: [[WORD(['proefstaal', 'proefstalen', 'testpotje', 'testpot', 'a5 formaat', 'kleurstaal', 'kleurstalen', 'colortester']), 'a sample (not a product to list)'],
    [/(?:Verfbenodigdheden|Schuurpapier|Schuuraccessoires|Constructielijmen|Muurvullers|Beschermende kleding|Veiligheids|Schoonmaakmiddelen|Voertuig|Haarkleur)/iu,
      'a DIY tool or supply (brush, sandpaper, sealant, filler, cleaner, work clothes) or car paint'],
    [END(['kwast', 'kwasten', 'roller', 'rollers', 'schuurpapier', 'schuurstrook', 'kit', 'siliconenkit', 'reservemes', 'tape', 'afplaktape', 'plamuur', 'reiniger',
      'reinigingsmiddel', 'handschoen', 'handschoenen', 'veiligheidsbril', 'steunschijf']), 'a DIY tool or supply (brush, sandpaper, sealant, filler, cleaner, work clothes) or car paint']],
  folderFirst: true,
  places: [
    [HD, 'Wallpaper', END(['behang', 'fotobehang', 'vliesbehang', 'behanglijm'])],
    [HD, 'Paint', END(['verf', 'lak en verf', 'beits', 'grondverf', 'muurverf', 'lak', 'houtlak', 'vernis', 'grondlak', 'metaallak', 'schoolbordverf', 'krijtverf',
      'perkoleum', 'hoogglans', 'zijdeglans', 'olie', 'houtolie', 'vloerlak', 'primer'])]
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
