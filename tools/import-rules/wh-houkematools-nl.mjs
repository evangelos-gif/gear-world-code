// Import rules for HoukemaTools NL (Daisycon programme 18769 "HoukemaTools (NL)", houkematools.nl, euros) on Construction
// Gear World (wave H part 4, chat 3, Sat 5 Dec 2026, lessons L272; Daisycon approval of 3 Dec 2026, chat 7's list). Feed of
// 4 Dec 2026: 3,942 rows of a Dutch tool shop, every row in the one folder "Bouwmaterialen|Gereedschap > Gereedschap", Dutch
// names (Einhell, Stanley, Güde, Powerplus, NEO, Multiblade): the name decides. Battery, mains and air tools, compressors,
// heaters and work lights to Power Tools / Site Equipment; hand tools and sets to Hand Tools; knee pads and safety glasses to
// PPE; loose consumables (sanding and cutting discs, drill bits, saw blades, oil, WD-40), garden machines and car parts stay
// out. Shown only in the Netherlands, in Dutch (sites/_shared/wave-h.js; ALL UPDATES of chat 4 before the import, L165).
import { legacyB, END } from './lib/wave-b.mjs';

const HT = 'Hand Tools', PT = 'Power Tools', SE = 'Site Equipment';
const S = legacyB({
  key: 'wh-houkematools-nl', network: 'daisycon', advertiserId: 18769, retailer: 'HoukemaTools NL', site: 'cgw', language: 'nl',
  shopUrl: 'https://www.houkematools.nl/', minPrice: 5, maxPrice: 5000, maxPerSubcategory: 600, folder: false,
  not: [[END(['schuurschijf', 'schuurschijven', 'schuurpapier', 'schuurvel', 'schuurvellen', 'slijpschijf', 'slijpschijven', 'doorslijpschijf', 'boor', 'boren', 'borenset', 'bit', 'bits', 'bitset',
      'zaagblad', 'zaagbladen', 'motorolie', 'olie', 'wd-40', 'smeermiddel', 'kettingolie', 'zaagketting', 'maaidraad', 'trimmerdraad', 'grasmaaier', 'bladblazer', 'kettingzaag',
      'heggenschaar', 'grastrimmer', 'bosmaaier', 'hogedrukreiniger', 'accu', 'lader', 'acculader', 'batterij', 'mixer', 'menger', 'garde',
      'bbq', 'barbecue', 'fountain', 'fontein', 'dompelpomp', 'radiator', 'hakselaar', 'quatrocharger', 'schuurpapierset', 'schuurbandenset', 'schuurgaas',
      'spijkers', 'nagels', 'nieten', 'takkenschaar', 'snoeizaag', 'snoeischaar', 'o-ringset']),
    'a loose consumable, a battery or charger alone, or a garden machine (not on Construction Gear World)']],
  places: [
    ['PPE', 'Knee Protection', END(['kniebeschermers', 'kniebeschermer', 'kniestukken'])],
    ['PPE', 'Eye & Face Protection', END(['veiligheidsbril', 'stofbril', 'gelaatsscherm'])],
    ['PPE', 'Hearing Protection', END(['gehoorbeschermer', 'gehoorbescherming', 'oorkappen'])],
    ['Workwear', 'Work Gloves', END(['handschoenen', 'werkhandschoenen'])],
    // Sealant and glazing cartridges ("Bison siliconenkit", "Beglazingskit") are not a kit of tools (Sat 5 Dec 2026 import report).
    [SE, 'Paint & Coatings', END(['siliconenkit', 'beglazingskit', 'acrylaatkit', 'montagekit', 'kit wit', 'kit bruin', 'kit transparant'])],
    [SE, 'Site Equipment', END(['heteluchtkanon', 'heater', 'kachel', 'bouwlamp', 'werklamp', 'straler', 'bouwstraler', 'ladder', 'trap', 'steiger', 'werkbank', 'zaagbok',
      'organizer', 'sorteerdoos', 'sorteerdozen', 'gereedschapskoffer', 'gereedschapskist', 'gereedschapswagen', 'gereedschapskast', 'koffer', 'stofzuiger', 'bouwstofzuiger',
      'kruiwagen', 'haspel', 'kabelhaspel', 'aggregaat', 'generator', 'ontvochtiger', 'droger', 'droogzuiger', 'zuiger', 'verlengsnoer'])],
    [PT, 'Power Tools', END(['boorhamer', 'breekhamer', 'sloophamer', 'klopboormachine', 'boormachine', 'schroefmachine', 'boorschroefmachine', 'slagschroevendraaier', 'slagmoersleutel',
      'haakse slijper', 'slijper', 'slijpmachine', 'schuurmachine', 'excentrische schuurmachine', 'cirkelzaag', 'decoupeerzaag', 'reciprozaag', 'afkortzaag', 'tafelzaag', 'invalzaag',
      'kettingzaag', 'multitool', 'freesmachine', 'bovenfrees', 'schaafmachine', 'heteluchtpistool', 'kitspuit', 'tacker', 'nietmachine', 'tepelmachine', 'compressor', 'lasapparaat',
      'combiset', 'combipack', 'starterkit', 'brushless', 'solo'])],
    [HT, 'Hand Tools', END(['zaagbeugel', 'metaalzaagbeugel', 'handzaag', 'zaag', 'schroevendraaier', 'schroevendraaierset', 'hamer', 'klauwhamer', 'moker', 'tang', 'tangen', 'sleutel',
      'steeksleutel', 'ringsleutel', 'dopsleutel', 'doppenset', 'ratel', 'waterpas', 'rolmaat', 'duimstok', 'beitel', 'vijl', 'troffel', 'spaan', 'cuttermes', 'mes', 'schaar',
      'lijmklem', 'klem', 'lijmtang', 'krimptang', 'gradenboog', 'verstekbak', 'dakbrander', 'set', 'gereedschapset', 'gereedschap'])],
  ],
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
