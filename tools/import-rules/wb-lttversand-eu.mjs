// Import rules for LTT Versand EU (Daisycon programme 21936 "LTT Versand (INT)", ltt-versand.de, euros) on Home Gear World
// — Priority B of «Λείπουν 28-11» (row 206), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026: 31,676 rows with
// English names in 762 folders of a German light, sound and stage shop ("Light|Lights for home & commercial use|Pendant
// lamps", "Light|Illuminants|LED lamps|LED Lamps socket E27", "Spare parts", "Trusses|...", "Sound|..."). Home Gear World
// lists its home lighting only, by the shop's own folders (at most 400 a group): wall, ceiling, pendant, recessed and
// table lights, LED bulbs, LED strips and their profiles and power supplies. Stage, event and studio equipment (the
// brands below, floodlights, effects, lasers, DMX, trusses, sound), outdoor lights (Garden Gear World has no line for
// it), power-track systems for shops, cables and spare parts stay out. Its line: Germany, France and Spain
// (English names: the all view with «delivers to …», never the UK view; sites/_shared/wave-c.js).
import { legacyB, WORD } from './lib/wave-b.mjs';

const LI = 'Lighting';
const STAGE = WORD(['showtec', 'showgear', 'dap', 'dap-audio', 'adj', 'american dj', 'chauvet', 'arri', 'briteq', 'futurelight', 'stairville', 'cameo', 'eurolite',
  'antari', 'smoke factory', 'naxpro', 'naxpro-truss', 'alutruss', 'roadinger', 'omnitronic', 'psso', 'dimavery', 'manfrotto', 'adam hall', 'highlite',
  'infinity', 'prolights', 'martin', 'robe', 'elation', 'dmx', 'stage', 'truss', 'flightcase', 'moving head']);
const HOME = 'Light\\|(?:Lights for home & commercial use|Illuminants|Deco lighting)\\|';
const S = legacyB({
  key: 'wb-lttversand-eu', network: 'daisycon', advertiserId: 21936, retailer: 'LTT Versand EU', site: 'hgw',
  shopUrl: 'https://www.ltt-versand.de/', minPrice: 5, maxPrice: 1500, maxPerSubcategory: 400,
  // The feed adds the folder's name to the product's ("SLV SIGHT LED, wall and ceiling light, black - Wall and ceiling lights").
  cut: [/\s+-\s+(?:Wall and ceiling lights|Pendant lamps|Recessed lights|Downlights|Mounting rings|Ambiance, table and upright lamps|Surface-mounted lights|Wetroom diffuser lights|Decorative lights|LED accessories|Accessories miscellaneous|LED Lamps?[^-]*|LED fluorescent tube[^-]*|Ballast units|LED stripes|Rope lights|Light chains|Miscellaneous light strips|LED profiles & mounting profiles|Accessories for deco lights|Light bulbs[^-]*|Standard lamps[^-]*|Halogen lamps[^-]*)\s*$/iu],
  not: [[STAGE, 'stage, event or studio equipment (not a home product)'], [/\bspare part|\bersatzteil/iu, 'a spare part']],
  pathPlaces: [
    [new RegExp(HOME + 'Wall and ceiling lights', 'iu'), LI, 'Wall Light', (w, raw) => /\bwall\b/i.test(raw) && !/\bceiling\b/i.test(raw)],
    [new RegExp(HOME + 'Wall and ceiling lights', 'iu'), LI, 'Ceiling Light'],
    [new RegExp(HOME + 'Pendant lamps', 'iu'), LI, 'Pendant Light'],
    [new RegExp(HOME + 'Recessed lights\\|Mounting rings', 'iu'), LI, 'Lighting Accessories'],
    [new RegExp(HOME + 'Recessed lights\\|(?:Recessed lights|Downlights)', 'iu'), LI, 'Ceiling Light'],
    [new RegExp(HOME + '(?:Surface-mounted lights|Wetroom diffuser lights)', 'iu'), LI, 'Ceiling Light'],
    [new RegExp(HOME + 'Ambiance, table and upright lamps', 'iu'), LI, 'Floor Lamp', (w, raw) => /\b(?:floor|standing|upright)\b/i.test(raw)],
    [new RegExp(HOME + 'Ambiance, table and upright lamps', 'iu'), LI, 'Table Lamp'],
    [new RegExp(HOME + '(?:Accessories for lights\\|Accessories miscellaneous|Decorative lights)', 'iu'), LI, 'Lighting Accessories'],
    [new RegExp(HOME + '(?:LED lamps\\|LED Lamps socket (?:E27|E14|GU10|GU5\\.3|G9|G4|GX53|R7s)|LED lamps\\|LED fluorescent tube|Multi-purpose lamps|Halogen lamps\\|Halogen lamps socket\\s+(?:E27|E14|G9|G4|GU10|GX5\\.3))', 'iu'), LI, 'Light Bulb'],
    [new RegExp(HOME + 'Ballast units', 'iu'), LI, 'Lighting Accessories'],
    [new RegExp(HOME + 'Light chains & LED stripes', 'iu'), LI, 'LED Strip Lights'],
    [new RegExp(HOME + '(?:LED profiles & mounting profiles|Accessories for deco lights)', 'iu'), LI, 'Lighting Accessories']
  ],
  pathOnly: 'not home lighting (stage, event, sound, outdoor, power tracks, cables or spare parts)'
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
