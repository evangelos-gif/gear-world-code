// Import rules for Verlichting.nl NL (Daisycon programme 17528, VerlichtingNL) on Home Gear World.
// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 22:00), chat 3, 30 Nov 2026 (lessons L253).
// Feed of 29 Nov 2026: 64,583 rows of lighting with Dutch names and Google folders: LED spots and downlighters, ceiling,
// wall, track and pendant lights, chandeliers, bulbs, some ceiling fans. Parts ("Onderdeel"), drivers, sensors, cables,
// sockets, emergency lights and light strips stay out. At most 3,000 per subcategory (the same ones every run).
// Shown only in the Netherlands, in Dutch.
import { daisyconEuShop } from './lib/wave-a.mjs';

const S = daisyconEuShop({
  key: 'wd-verlichting-nl', advertiserId: 17528, retailer: 'Verlichting.nl NL', language: 'nl',
  shopUrl: 'https://www.verlichting.nl/',
  minPrice: 5, maxPrice: 3000, maxPerSubcategory: 3000,
  notPath: /Verlichtingsaccessoires|Accessoires voor|Stroomregelaars|Bewegingssensoren|Elektronica|Stopcontacten|Noodverlichting|Lichtslangen|Grondspots|Bevestigingsmateriaal/i,
  notPathWhy: 'a lighting part, driver, sensor, cable or emergency light (not a lamp for the home)',
  notName: /\b(?:Onderdeel|Toebehoren|Driver|Eindkap|Montage ?set|Kabel)\b/i, notNameWhy: 'a part of a lamp',
  pathPlaces: [[/Kroonluchters/i, 'Lighting', 'Pendant Light'], [/Plafondverlichting/i, 'Lighting', 'Ceiling Light'], [/Railverlichting/i, 'Lighting', 'Ceiling Light'],
    [/Muurverlichting/i, 'Lighting', 'Wall Light'], [/LED-lampen|Lichtbronnen/i, 'Lighting', 'Light Bulb'], [/Schijnwerpers/i, 'Lighting', 'Ceiling Light']],
  fallback: ['Lighting', 'Ceiling Light'],
});
// The big folder "Lichtarmaturen" holds lamps and bulbs together; the name's head (before the first "|") says which: a
// "Tafellamp" is a table lamp, a "Globelamp", "Steeklamp", "Buislamp" or a box of bulbs ("Doos 4x ...") is a bulb.
const BY_NAME = [
  [/Tafellamp|Bureaulamp|Leeslamp/i, 'Table Lamp'], [/Vloerlamp|Staande lamp/i, 'Floor Lamp'], [/Hanglamp|Kroonluchter|Pendel/i, 'Pendant Light'],
  [/Wandlamp|Wandspot|Wandarmatuur|Wandlicht/i, 'Wall Light'], [/Plafondlamp|Plafonni[eè]re|Downlight|Inbouwspot|Opbouwspot|Railspot|Plafondspot/i, 'Ceiling Light'],
  [/^Doos \d+x|Globelamp|Steeklamp|Buislamp|Kaarslamp|Filamentlamp|Reflectorlamp|Metaaldamplamp|Halogeen|Lichtbron|\bGU10\b.*\bSpot\b|\bLED[- ]?lamp\b|\bPL-?[CLT]\b/i, 'Light Bulb']
];
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const displayName = S.displayName;
export function classify(p) {
  const r = S.classify(p);
  if (r.reject || r.siteCategory !== 'Lighting') return r;
  const head = String(r.name || '').split('|')[0];
  if (/Tuinlamp|Tuinspot|Tuinverlichting|Sokkellamp|Grondspot|Buitenlamp|Prikspot|^Garden Lights\b/i.test(head)) return { reject: 'garden or outdoor light (Garden Gear World)' };
  // A brand and a lamp socket first ("Calex E27 LED Edison Lamp"): a bulb.
  if (/^\S+(?: \S+)? (?:E27|E14|GU10|GU5\.3|G9|G4|B22|R7s|MR16)\b/i.test(head) && !/Tafellamp|Hanglamp|Wandlamp|Vloerlamp|Plafond/i.test(head)) return { ...r, subcategory: 'Light Bulb', doubt: undefined };
  for (const [re, sub] of BY_NAME) if (re.test(head)) return { ...r, subcategory: sub, doubt: undefined };
  return r;
}
