// The place of a builders' merchant product (Bradfords, MGM Timber: Adtraction UK, wave H part 4, chat 3, 5 Dec 2026, lessons
// L272) on the two legacy sites that sell what a builder or a gardener buys: garden buildings, fencing, decking, paving,
// gravel and garden furniture to Garden Gear World (lib/garden.mjs first), and tools, workwear, safety footwear, PPE, fixings,
// paint and building materials to Construction Gear World. Bathroom suites, boilers and radiators, kitchen units and
// electrical fittings are not on either site (left out, not guessed).
import { gardenPlace } from './garden.mjs';
import { W } from './wave3-legacy.mjs';

const c = (cat, sub) => ({ site: 'cgw', siteCategory: cat, subcategory: sub });
const g = (cat, sub) => ({ site: 'ggw', siteCategory: cat, subcategory: sub });

export const NOT_LISTED = /\b(?:baths?|bath panels?|shower(?:s| enclosures?| trays?| screens?| valves?| heads?)?|basins?|toilets?|wc|cisterns?|bidets?|vanity units?|taps?|mixers?|boilers?|radiators?|radiator valves?|thermostats?|heating programmers?|water heaters?|cylinders?|kitchen (?:cabinets?|units?|worktops?|sinks?)|wall units?|base units?|larder|end panels?|plug sockets?|light switch(?:es)?|consumer units?|light fittings?|downlights?|extractor fans?|gift ?cards?|vouchers?|delivery|test product)\b/i;

export function builderPlace(name, folder = '') {
  const n = String(name || '');
  const f = String(folder || '');
  const t = `${n} ${f}`;
  if (NOT_LISTED.test(n) || /bathroom|heating|boilers?|radiators|kitchen|electrical|lighting|cistern|brassware|showers|baths|taps/i.test(f)) return { reject: 'bathroom, heating, kitchen or electrical (not on CGW or GGW)' };
  // Garden first: sheds, cabins, greenhouses, fencing, gates, decking, paving, gravel, planters, garden furniture.
  if (/garden|shed|cabin|summerhouse|greenhouse|fenc|gate|decking|paving|patio|gravel|kerbs?|edging|landscap|planter|sleepers?|log stores?|pergola|gazebo|arbour/i.test(f) || W(['sheds?', 'log cabins?', 'summerhouses?', 'greenhouses?', 'fence panels?', 'fence posts?', 'gates?', 'decking', 'deck boards?', 'paving', 'patio slabs?', 'gravel', 'planters?', 'pergolas?', 'arbours?', 'garden furniture']).test(n)) {
    // The shop's own words first ("Composite Decking Board" is decking, not a shed; "Raised Bed" a planter).
    if (W(['decking', 'deck boards?', 'decking boards?', 'paving', 'patio slabs?', 'kerbs?', 'edgings?', 'gravel', 'sleepers?', 'setts', 'cobbles?']).test(n)) return g('Garden Buildings, Fencing & Storage', 'Decking & landscaping');
    if (W(['fence panels?', 'fence posts?', 'fencing', 'gates?', 'trellis(?:es)?', 'lattices?', 'screens?', 'fence slats?']).test(n)) return g('Garden Buildings, Fencing & Storage', 'Fencing & screening');
    if (W(['planters?', 'raised beds?', 'troughs?']).test(n)) return g('Plants, Growing & Garden Care', 'Pots & planters');
    const p = gardenPlace(n, f);
    if (p) return { site: 'ggw', ...p };
    if (/shed|potting|workshop|store/i.test(t)) return g('Garden Buildings, Fencing & Storage', 'Sheds');
    if (/cabin|summerhouse|garden room/i.test(t)) return g('Garden Buildings, Fencing & Storage', 'Summerhouses & log cabins');
    if (/greenhouse/i.test(t)) return g('Garden Buildings, Fencing & Storage', 'Greenhouses');
    if (/fenc|gate|trellis|post/i.test(t)) return g('Garden Buildings, Fencing & Storage', 'Fencing & screening');
    if (/decking|paving|patio|gravel|kerb|edging|sleeper|landscap|slab|setts|cobble/i.test(t)) return g('Garden Buildings, Fencing & Storage', 'Decking & landscaping');
    if (/planter/i.test(t)) return g('Plants, Growing & Garden Care', 'Pots & planters');
  }
  // Safety footwear and workwear.
  if (/footwear|boots|safety shoes/i.test(f) || W(['safety boots?', 'safety shoes?', 'safety trainers?', 'rigger boots?', 'dealer boots?', 'work boots?', 'wellingtons?', 'wellies']).test(n)) {
    if (/rigger/i.test(n)) return c('Safety Boots', 'Rigger Boots');
    if (/wellington|wellies/i.test(n)) return c('Safety Boots', 'Wellingtons');
    if (/trainers?/i.test(n)) return c('Safety Boots', 'Safety Trainers');
    if (/shoes?/i.test(n)) return c('Safety Boots', 'Safety Shoes');
    return c('Safety Boots', 'Safety Boots');
  }
  // Clothing words only for clothing ("Insulation Jacket" for a valve, "Base Coat Render" and "Thin Coat Angle Bead" are not).
  const clothes = /clothing|workwear|trousers|shorts|t-shirts|sweatshirts|jackets|coats|hi-vis|gloves|coveralls|fleeces|knitwear|headwear/i.test(f)
    || (/(?:^|\s-\s)(?:XXS|XS|S|M|L|XL|XXL|XXXL|\d?XL|\d{2}[RSL]?)\s*$/i.test(n) && !/render|bead|insulation|valve|pipe|primer|paint|plaster|coat\s+\d/i.test(n))
    || /\b(?:dickies|scruffs|snickers|hard yakka|caterpillar|apache|portwest|regatta|dewalt workwear|blaklader|helly hansen|stanley workwear|site king)\b/i.test(n);
  if (!clothes && /\b(?:jackets?|coats?|trousers?|shirts?|hoodies?|gloves?)\b/i.test(n) && !/\bgloves?\b/i.test(n)) return builderMaterial(n, f);
  if (W(['hi[- ]?vis', 'high visibility']).test(n)) return c('Workwear', 'Hi-Vis');
  if (W(['work gloves?', 'gloves?', 'gauntlets?']).test(n)) return c('Workwear', 'Work Gloves');
  if (W(['trousers?', 'combat trousers?', 'cargo trousers?']).test(n)) return c('Workwear', 'Work Trousers');
  if (W(['shorts']).test(n)) return c('Workwear', 'Work Shorts');
  if (W(['t-?shirts?', 'polo shirts?', 'polos?', 'shirts?']).test(n)) return c('Workwear', 'Shirts, Polos & T-Shirts');
  if (W(['hoodies?', 'sweatshirts?', 'jumpers?']).test(n)) return c('Workwear', 'Hoodies & Sweatshirts');
  if (W(['jackets?', 'coats?', 'parkas?']).test(n)) return c('Workwear', 'Jackets & Coats');
  if (W(['fleeces?', 'softshells?']).test(n)) return c('Workwear', 'Fleeces & Softshells');
  if (W(['bodywarmers?', 'gilets?']).test(n)) return c('Workwear', 'Bodywarmers & Gilets');
  if (W(['coveralls?', 'overalls?', 'bib and brace']).test(n)) return c('Workwear', 'Coveralls & Overalls');
  // PPE.
  if (W(['safety glasses', 'safety spectacles', 'goggles', 'face shields?', 'visors?']).test(n)) return c('PPE', 'Eye & Face Protection');
  if (W(['ear defenders?', 'ear ?plugs?', 'ear muffs?']).test(n)) return c('PPE', 'Hearing Protection');
  if (W(['dust masks?', 'respirators?', 'ffp[123]', 'masks?']).test(n)) return c('PPE', 'Respiratory Protection');
  if (W(['hard hats?', 'safety helmets?', 'bump caps?']).test(n)) return c('PPE', 'Head Protection');
  if (W(['knee pads?', 'kneepads?']).test(n)) return c('PPE', 'Knee Protection');
  if (W(['first aid']).test(n)) return c('PPE', 'First Aid');
  // Power tools (a battery or mains tool) and their accessories.
  if (/\b\d{2}\s?v\b|\bcordless\b|\bbrushless\b|\b\d{3,4}\s?w\b/i.test(n) && W(['drills?', 'drivers?', 'grinders?', 'saws?', 'sanders?', 'planers?', 'routers?', 'multi[- ]?tools?', 'nailers?', 'impact wrench(?:es)?', 'breakers?', 'mixers?', 'heat guns?', 'kits?', 'combi']).test(n)) return c('Power Tools', 'Power Tools');
  if (/drill bits|saw & plane blades|grinding|cutting discs|sanding|driver bits|countersinks|saw blades|core drills|sds/i.test(f) || W(['drill bits?', 'saw blades?', 'cutting discs?', 'grinding discs?', 'flap discs?', 'sanding (?:sheets?|belts?|discs?)', 'driver bits?', 'core drills?', 'hole saws?']).test(n)) return c('Power Tools', 'DIY');
  // Hand tools.
  if (/plastering|rendering|trowel|jointer|float/i.test(t)) return c('Hand Tools', 'Painting & Decorating');
  if (/paint brushes|rollers|decorating/i.test(f) || W(['paint brushes?', 'rollers?', 'roller sets?', 'scrapers?', 'filling knives?']).test(n)) return c('Hand Tools', 'Painting & Decorating');
  if (/plumbing tools/i.test(f) || W(['pipe cutters?', 'pipe benders?', 'pipe wrench(?:es)?', 'grips']).test(n)) return c('Hand Tools', 'Plumbing Tools');
  if (/shovels|spades|forks|rakes/i.test(f) || W(['shovels?', 'spades?', 'rakes?', 'forks?', 'pick ?axes?', 'mattocks?', 'crowbars?', 'wrecking bars?']).test(n)) return c('Hand Tools', 'Hand Tools');
  if (/screwdrivers|hex keys|hand tools|hammers|spanners|pliers|measuring|levels|saws -|tape measures|chisels|clamps|knives|cutters/i.test(f) || W(['screwdrivers?', 'hex keys?', 'allen keys?', 'hammers?', 'mallets?', 'spanners?', 'wrench(?:es)?', 'pliers', 'tape measures?', 'spirit levels?', 'levels?', 'chisels?', 'clamps?', 'utility knives', 'knives', 'hand ?saws?', 'hacksaws?', 'tool ?(?:box|bag|chest|kit)s?', 'socket sets?', 'ladders?', 'step ?ladders?', 'wheelbarrows?']).test(n)) return c('Hand Tools', 'Hand Tools');
  // Paint and wood care.
  if (/wood stains|varnish|dyes|preservatives|treatments|oils/i.test(f) || W(['wood stains?', 'varnish(?:es)?', 'wood oils?', 'decking oils?', 'preservers?', 'preservatives?']).test(n)) return c('Site Equipment', 'Wood Stain & Oil');
  if (/paints|primers|undercoat|fillers|sealants|adhesives|coatings/i.test(f) || W(['paints?', 'emulsions?', 'gloss', 'primers?', 'undercoats?', 'fillers?', 'sealants?', 'silicones?', 'adhesives?', 'caulks?', 'expanding foams?']).test(n)) return c('Site Equipment', 'Paint & Coatings');
  return builderMaterial(n, f);
}

function builderMaterial(n, f) {
  // Fixings and building materials.
  if (/screws|nails|brads|bolts|fixings|anchors|plugs|ties|brackets|hardware|door furniture|locks|latches/i.test(f) || W(['screws?', 'nails?', 'brads?', 'bolts?', 'nuts?', 'washers?', 'wall plugs?', 'anchors?', 'brackets?', 'hinges?', 'latches?', 'padlocks?', 'locks?', 'handles?']).test(n)) return c('Site Equipment', 'DIY');
  if (/bricks|blocks|lintels|walling|roof|slates|tiles|guttering|fascia|cladding|drainage|pipe|fittings|insulation|plasterboard|plywood|mdf|osb|timber|mouldings|skirting|architrave|doors|frames|windows|flooring|cement|mortar|aggregates|sand|render|plaster|lead|membranes?|damp|ventilation|chambers|covers|manhole|levelling|concrete|eps|pir|epdm|glass fibre|dry verge|ridge|hip|felt|battens?|joists?|sheet materials/i.test(f)) return c('Site Equipment', 'DIY');
  if (W(['bricks?', 'blocks?', 'lintels?', 'roof tiles?', 'slates?', 'guttering', 'downpipes?', 'fascias?', 'soffits?', 'cladding', 'insulation', 'plasterboards?', 'plywood', 'mdf', 'osb', 'timber', 'cls', 'battens?', 'joists?', 'skirting', 'architraves?', 'mouldings?', 'doors?', 'door frames?', 'roof windows?', 'flooring', 'laminate', 'vinyl', 'cement', 'mortar', 'aggregates?', 'ballast', 'sand', 'render', 'plaster', 'lead', 'membranes?', 'damp proof', 'concrete']).test(n)) return c('Site Equipment', 'DIY');
  if (/mops|buckets|bins|brooms|cleaning|consumables/i.test(f)) return c('Site Equipment', 'Laundry & Cleaning');
  return { reject: 'no place on CGW or GGW for this name' };
}
