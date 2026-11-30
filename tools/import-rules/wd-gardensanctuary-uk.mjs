// Import rules for Garden Sanctuary UK (Awin programme 57285, gardensanctuary.co.uk) on Garden Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 29 Nov 2026: 1,516 rows in pounds with no folders, a mixed home and garden shop (garden furniture sets, fountains,
// gazebos, heaters, planters, but also treadmills and office chairs). Only the garden products: the shop's words place
// them; what no garden word places stays out. The UK default: no delivery line.
import { legacyB, WORD } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wd-gardensanctuary-uk', advertiserId: 57285, retailer: 'Garden Sanctuary UK', site: 'ggw', language: 'en',
  currency: 'GBP', hosts: ['gardensanctuary.co.uk'], minPrice: 10, maxPrice: 5000, maxPerSubcategory: 400,
  not: [[WORD(['treadmills?', 'office', 'desk', 'gaming', 'sofa bed', 'bed frame', 'wardrobe', 'dressing table', 'bar stools?', 'kitchen', 'bathroom', 'cat', 'dog', 'pet', 'kids?', 'children']), 'not a garden product (home, office, fitness or pets)']],
  places: [
    ['Garden Furniture & Outdoor Living', 'Garden Furniture Sets', WORD(['dining sets?', 'furniture sets?', 'bistro sets?', 'sofa sets?', 'rattan sets?', 'patio sets?', 'conversation sets?'])],
    ['Garden Furniture & Outdoor Living', 'Gazebos & Shade', WORD(['gazebos?', 'pergolas?', 'parasols?', 'umbrellas?', 'awnings?', 'canopy', 'canopies', 'sun shades?', 'sail shades?'])],
    ['Garden Furniture & Outdoor Living', 'Garden Chairs & Loungers', WORD(['sun loungers?', 'loungers?', 'deck chairs?', 'garden chairs?', 'swing chairs?', 'hammocks?', 'egg chairs?'])],
    ['Garden Furniture & Outdoor Living', 'Garden Tables', WORD(['garden tables?', 'patio tables?', 'picnic tables?', 'bistro tables?'])],
    ['Garden Furniture & Outdoor Living', 'Garden Benches', WORD(['benches', 'bench'])],
    ['Garden Furniture & Outdoor Living', 'Patio Heaters & Fire Pits', WORD(['patio heaters?', 'fire pits?', 'firepits?', 'chimineas?', 'heaters?'])],
    ['Garden Furniture & Outdoor Living', 'Water Features', WORD(['fountains?', 'water features?', 'bird ?baths?', 'ponds?'])],
    ['Garden Buildings, Fencing & Storage', 'Garden Storage', WORD(['storage boxes', 'storage box', 'sheds?', 'log stores?', 'greenhouses?', 'cold frames?'])],
    ['Plants, Growing & Garden Care', 'Planters & Pots', WORD(['planters?', 'plant pots?', 'raised beds?', 'plant stands?', 'trellis', 'arches?'])],
    ['Outdoor Lighting & Garden Electrical', 'Solar & Garden Lights', WORD(['solar lights?', 'garden lights?', 'string lights?', 'lanterns?'])],
    ['Garden Furniture & Outdoor Living', 'Camping & Picnic', WORD(['camping', 'picnic'])]
  ]
});
export const RULES = S.RULES;
export const displayName = S.displayName;
export const classify = S.classify;
export const rowInfo = S.rowInfo;
