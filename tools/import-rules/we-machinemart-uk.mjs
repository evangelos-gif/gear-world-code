// Import rules for Machine Mart (Awin 3131, machinemart.co.uk, pounds) on Construction Gear World (tools, workshop and site
// equipment) and Garden Gear World (powered garden machinery).
// Second command of 1 Dec 2026 (extras of chat 7, sheet tab «Έξτρα 3 · 1-12»), chat 3, list tools/massive/wave-f-1201.json (lessons L260).
// Feed of 30 Nov 2026: 15,019 rows in 809 shop folders (Clarke, Sealey, Draper, Laser ...). Placed by the folder; vehicle
// workshop tools to Hand Tools > Vehicle Servicing. Bicycle items, flue pipes, oils and chemicals stay out. Only UK
// delivery (chat 7, its delivery page): the UK default.
import { rulesOf, shopOf, noSale, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'we-machinemart-uk', advertiserId: 3131, retailer: 'Machine Mart UK', currency: 'GBP',
  shop: shopOf('machinemart.co.uk'), sites: ['cgw', 'ggw'], minPrice: 5, maxPrice: 6000, maxPerSubcategory: 2500 });

export const displayName = name => noSale(String(name || '')).replace(/\s{2,}/g, ' ').trim();

const OUT = /bicycle|flue pipe|oils?,|lubricant|fuel additive|adhesive|sealant|chemical|paint\b|sweets|clothing|footwear/i;
const GARDEN = [
  [/lawnmower|lawn mower/i, 'Lawnmowers & Accessories'], [/line trimmer|brushcutter/i, 'Grass Trimmers'], [/hedge trimmer/i, 'Hedge Trimmers'],
  [/blower|leaf vac/i, 'Garden Blowers'], [/chainsaw/i, 'Chainsaws & Accessories'], [/shredder/i, 'Garden Shredders'], [/tiller|rotavator|cultivator/i, 'Tillers'],
];
const VEHICLE = /brake|timing|steering|suspension|engine|diesel|oil filter|wheel & tyre|tyre|panel beating|body repair|automotive|auto electric|jump start|battery charger|trolley jack|car jack|axle stand|motorcycle|vehicle|garage|ramps?\b/i;
const POWER = /impact driver|nail gun|staple gun|soldering|multimeter|tester|drill|saw|grinder|sander|router|planer|impact wrench|nailer|stapler|multi-?tool|power tool|batteries & chargers|heat gun|polisher|rotary tool|engraver|jigsaw|breaker|sds|biscuit|mixer|cordless|sanding|cutting disc|bits?\b/i;
const STORAGE = /storage|tool chest|cabinet|tool box|workbench|modular workshop|louvred|shelving|racking|safe|hazardous substance/i;
const SITE = /pallet truck|sack truck|airless|hvlp|spray gun|spraying|sandblast|gritblast|lathe|milling|press(es)?\b|drum handling|vibrating poker|cable reel|extension lead|tarpaulin|tie down|valves?, gauges|grease gun|air hose|drain pan|generator|compressor|airline|air tool|weld|pressure washer|pump|scaffold|platform|ladder|steps|work light|floodlight|torch|compactor|rammer|heater|fan|dehumidifier|air conditioner|matting|flooring|jack|lift|hoist|winch|trolley/i;
const PPE = /glove|goggle|mask|respirat|ear defender|hard hat|safety|first aid|helmet/i;
const HAND = /puller|separator|caliper|micrometer|pry|crow ?bar|pipe bender|padlock|disc lock|spanner|socket|ratchet|screwdriver|plier|snips|cutters|torque|torx|hammer|chisel|clamp|cramp|vice|file|wire brush|tool kit|tool set|hex|allen|level|measur|tape|knife|nails|staples|tool|wrench|punch|crimp|extractor|tap and die|scraper/i;

export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  const f = String(feedCategory || '');
  const cgw = s => ({ site: 'cgw', siteCategory: s[0], subcategory: s[1], name: n });
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || /\b(gift card|voucher|extended warranty)\b/i.test(n)) return { reject: 'gift card or service' };
  if (OUT.test(f)) return { reject: 'bicycle item, flue pipe, chemical or clothing' };
  for (const [re, sub] of GARDEN) if (re.test(f)) return { site: 'ggw', siteCategory: 'Power Garden Tools', subcategory: sub, name: n };
  if (/garden sprayer/i.test(f)) return { site: 'ggw', siteCategory: 'Watering & Irrigation', subcategory: 'Pressure Sprayers & Accessories', name: n };
  if (/cutting and pruning/i.test(f)) return { site: 'ggw', siteCategory: 'Garden Tools', subcategory: 'Loppers, Pruners & Saws', name: n };
  if (/great gifts|office chair|twin packs/i.test(f)) return { reject: 'mixed gift folder or office furniture' };
  if (/garden hose|hose accessor/i.test(f)) return { site: 'ggw', siteCategory: 'Watering & Irrigation', subcategory: 'Hose Pipes', name: n };
  if (VEHICLE.test(f)) return cgw(['Hand Tools', 'Vehicle Servicing']);
  if (/vacuum/i.test(f)) return cgw(['Site Equipment', 'Vacuum Cleaners']);
  if (STORAGE.test(f)) return cgw(['Site Equipment', 'Storage & Site Containers']);
  if (/work light|floodlight|torch/i.test(f)) return cgw(['Site Equipment', 'Lighting']);
  if (PPE.test(f)) return cgw(['PPE', 'PPE']);
  if (POWER.test(f)) return cgw(['Power Tools', 'Power Tools']);
  if (SITE.test(f)) return cgw(['Site Equipment', 'Industrial Equipment']);
  if (HAND.test(f)) return cgw(['Hand Tools', 'Hand Tools']);
  return { reject: 'no CGW place for this folder' };
}
