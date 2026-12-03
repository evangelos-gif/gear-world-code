// Import rules for Lights.co.uk (Awin 7574, feed 23127, lights.co.uk, pounds) on Home and Garden Gear World (wave H, chat 3,
// 3 Dec 2026, lessons L272). Approved by Awin (plan block «Πέμ 3/12 ~09:40» of chat 7); feed of 42,845 rows read on
// 3 Dec 2026 (Awin refresh 3 Dec 18:23, one row per product page, all in stock).
//  - A UK shop: no delivery line (the sites' default is GB), so no ALL UPDATES is needed before the import.
//  - Only its "Lighting" folder (41,638 rows). Heaters, appliance spares, gadgets, decorations, bathroom and BBQ things out.
//  - Outdoor lights (garden, path, spike, flood, security, solar, festoon) -> GGW "Outdoor Lighting & Garden Electrical";
//    every other light -> HGW "Lighting" by the words of the name (lib/hgw-home.mjs, the site's own subcategories, L56);
//    recessed lights, downlights, spotlights and LED panels -> Ceiling Light, hanging lamps -> Pendant Light.
//  - At most 4,000 cards per subcategory (L164), so the 42,000 lights do not bury the other shops of the site.
import { homePlace, homeName } from './lib/hgw-home.mjs';
import { W, clean, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = {
  key: 'wh-lights-co-uk',
  advertiserId: 7574,
  retailer: 'Lights.co.uk',
  currency: 'GBP',
  shop: /^https:\/\/www\.lights\.co\.uk\//i,
  sites: ['hgw', 'ggw'],
  minPrice: 5,
  maxPrice: 3000,
  maxPerSubcategory: 4000
};

export function feedFiles(archive) { return [`${archive}/AWIN_7574_23127.csv.gz`, `${archive}/AWIN_7574_23127.csv`]; }

const OUTDOOR = W(['outdoor', 'garden', 'patio', 'path lights?', 'path lamps?', 'bollards?', 'spike lights?', 'ground spikes?', 'spikes?',
  'floodlights?', 'flood lights?', 'security lights?', 'solar', 'festoon', 'deck lights?', 'decking lights?', 'in-ground', 'recessed ground',
  'ground lights?', 'post lights?', 'post lamps?', 'pillar lights?', 'path luminaires?', 'way lights?', 'step lights?', 'pond']);
// IP44/IP54 alone is not "outdoor": bathroom ceiling lights have it too (dry run 3 Dec 2026).
const OUT = W(['heaters?', 'fans?(?! light)', 'ceiling fans?', 'remote controls?', 'transformers?', 'drivers?', 'cables?', 'plugs?', 'sockets?',
  'switch(?:es)?', 'dimmers?', 'sensors?(?! light)', 'mounting', 'mounts?', 'brackets?', 'connectors?', 'spare', 'replacement', 'adapters?', 'rails?', 'tracks?', 'track systems?']);

function gardenPlace(n) {
  const s = (sub) => ({ siteCategory: 'Outdoor Lighting & Garden Electrical', subcategory: sub });
  if (W(['solar']).test(n)) return s('Solar lights');
  if (W(['festoon', 'string lights?', 'fairy lights?']).test(n)) return s('String & festoon lights');
  if (W(['floodlights?', 'flood lights?', 'security lights?', 'spotlights?']).test(n)) return s('Floodlights & security lights');
  if (W(['path lights?', 'path lamps?', 'bollards?', 'spike lights?', 'spikes?', 'ground spikes?', 'post lights?', 'post lamps?', 'pillar lights?', 'way lights?', 'in-ground', 'ground lights?', 'recessed ground', 'deck lights?', 'decking lights?', 'step lights?']).test(n)) return s('Path & spike lights');
  if (W(['lanterns?']).test(n)) return s('Lanterns');
  if (W(['wall lights?', 'wall lamps?', 'wall luminaires?', 'up(?:\\s|-)?(?:and|&)(?:\\s|-)?down']).test(n)) return s('Wall lights');
  return s('Outdoor lights');
}

export function classify({ name, feedCategory = '' }) {
  const n = noSale(clean(name));
  if (!n) return { reject: 'no name' };
  if (!/^lighting$/i.test(String(feedCategory).trim())) return { reject: 'not the Lighting folder (heaters, spares, gadgets, decorations)' };
  if (SERVICE.test(n)) return { reject: 'gift card or service' };
  const head = n.split(',')[0];
  if (OUT.test(head) && !W(['lights?', 'lamps?', 'luminaires?', 'chandeliers?', 'pendants?', 'sconces?']).test(head)) return { reject: 'a part or accessory, not a light' };
  const cardName = homeName(n).slice(0, 120).replace(/[,\s]+$/, '');
  if (OUTDOOR.test(n)) return { site: 'ggw', ...gardenPlace(n), name: cardName };
  // "3-bulb", "8-light" count the lights, not bulbs to buy; "... with a grey lampshade" is a pendant (dry run 3 Dec 2026).
  const t = head.replace(/\b\d+-(?:bulbs?|lights?|flames?|lamps?)\b/gi, ' ').replace(/\s+with\s+.*$/i, '').replace(/\s{2,}/g, ' ').trim();
  if (W(['hanging lamps?', 'hanging lights?', 'suspended lights?', 'suspension lights?']).test(t)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: 'Pendant Light', name: cardName };
  if (W(['recessed', 'downlights?', 'down lights?', 'spotlights?', 'spots?', 'track lights?', 'ceiling spotlights?', 'led panels?', 'panels?']).test(t) && !W(['wall'] ).test(t)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: 'Ceiling Light', name: cardName };
  const p = homePlace(t) || homePlace(head);
  if (!p || p.siteCategory !== 'Lighting') {
    if (W(['luminaires?', 'lights?', 'spotlights?', 'downlights?', 'recessed']).test(head)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: 'Ceiling Light', name: cardName };
    if (W(['lamps?']).test(head)) return { site: 'hgw', siteCategory: 'Lighting', subcategory: 'Table Lamp', name: cardName };
    return { reject: 'no lighting place for the name' };
  }
  return { site: 'hgw', ...p, name: cardName };
}
