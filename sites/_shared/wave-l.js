// Wave L1 (chat 3, 29 Dec 2026, lessons L393): the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει
// τίποτα που να το έχουμε και να μην το έχει βάλει στα sites». The delivery lines of the shops outside the UK, in the same form as
// WAVE_K (./wave-k.js), spread by waveDelivery(code) of ./wave-a.js. The countries are the Awin feed list's region (report of
// 29 Dec 2026 14:25), one country each; a feed in US dollars = the US only. The lines go live with ALL UPDATES BEFORE the
// import (L165, L194). The UK shops of the wave (Easylife, Rit Concept, Emma UK, And Keep, EcoFlow UK, Estella Bartlett, Oxygen
// Clothing) need no line: the sites' default is GB.
const SRC = 'chat 3, 29 Dec 2026 (wave L1: Awin downloads of 29 Dec 2026 14:25)';
const SRC3 = 'chat 3, 30 Dec 2026, wave L3 (the owner, 29 Dec 2026: «να βάλεις όσα μπορείς»): the programme\'s own country and language in its Daisycon name and links; Levi\'s by levi.com/info/shipping';
const SRC4 = 'chat 3, 31 Dec 2026, wave L4 (Awin approval of 30 Dec 2026): dollars and country=US in the feed links';
const SRC2 = 'chat 3, 29 Dec 2026 (wave L2: the unused feeds on GW-PC)';

export const WAVE_L = Object.freeze([
  { site: 'agw', retailer: 'reifen DE', countries: ['DE'], source: SRC },
  { site: 'bgw', retailer: 'moto-tyres.ie IE', countries: ['IE'], source: SRC },
  { site: 'bgw', retailer: 'MotorradreifenDirekt DE', countries: ['DE'], source: SRC },
  { site: 'bgw', retailer: 'MotorradreifenDirekt AT', countries: ['AT'], source: SRC },
  { site: 'bgw', retailer: 'Finbike NL', countries: ['NL'], source: SRC },
  { site: 'bgw', retailer: 'BurchdaBikes US', countries: ['US'], source: SRC },
  { site: 'sgw', retailer: 'Finbike NL', countries: ['NL'], source: SRC },
  { site: 'sgw', retailer: 'Eskute DE', countries: ['DE'], source: SRC },
  { site: 'sgw', retailer: 'BurchdaBikes US', countries: ['US'], source: SRC },
  { site: 'sgw', retailer: 'H2O Athletics US', countries: ['US'], source: SRC4 },
  { site: 'tgw', retailer: 'Power Queen US', countries: ['US'], source: SRC },
  { site: 'pgw', retailer: 'Yuplay US', countries: ['US'], source: SRC },
  { site: 'cgw', retailer: 'scheppach DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'ggw', retailer: 'scheppach DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'HANRO DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'mgw', retailer: 'HANRO DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'BrillenPlatz DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'Stylevana DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'Vooglam US', countries: ['US'], source: SRC },
  // Wave L2 (lessons L395): the shops of the unused feeds of GW-PC. The UK ones (Cosori UK, Skirting World, IT-Supplies UK) need no line.
  { site: 'wgw', retailer: 'Kastner Oehler AT', countries: ['AT'], language: 'de', source: SRC2 },
  { site: 'mgw', retailer: 'Kastner Oehler AT', countries: ['AT'], language: 'de', source: SRC2 },
  { site: 'kgw', retailer: 'Kastner Oehler AT', countries: ['AT'], language: 'de', source: SRC2 },
  { site: 'hgw', retailer: 'Kastner Oehler AT', countries: ['AT'], language: 'de', source: SRC2 },
  { site: 'wgw', retailer: 'Kastner Oehler DE', countries: ['DE'], language: 'de', source: SRC2 },
  { site: 'mgw', retailer: 'Kastner Oehler DE', countries: ['DE'], language: 'de', source: SRC2 },
  { site: 'kgw', retailer: 'Kastner Oehler DE', countries: ['DE'], language: 'de', source: SRC2 },
  { site: 'hgw', retailer: 'Kastner Oehler DE', countries: ['DE'], language: 'de', source: SRC2 },
  { site: 'hgw', retailer: 'sikaic US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Nadula US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Sunber Hair US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Klaiyi Hair US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Anastasia Beverly Hills US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Verb Products US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Musinsa US', countries: ['US'], source: SRC2 },
  { site: 'mgw', retailer: 'Musinsa US', countries: ['US'], source: SRC2 },
  { site: 'hgw', retailer: 'Sams Club US', countries: ['US'], source: SRC2 },
  { site: 'wgw', retailer: 'Sams Club US', countries: ['US'], source: SRC2 },
  { site: 'mgw', retailer: 'Sams Club US', countries: ['US'], source: SRC2 },
  { site: 'kgw', retailer: 'Sams Club US', countries: ['US'], source: SRC2 },
  { site: 'tgw', retailer: 'Kentfaith US', countries: ['US'], source: SRC2 },
  // Wave L3 (lessons L396): Daisycon shops. BricoInn and Startselect UK (pounds, delivered in the UK) need no line.
  { site: 'wgw', retailer: 'Levis NL', countries: ['NL', 'BE'], language: 'nl', source: SRC3 },
  { site: 'mgw', retailer: 'Levis NL', countries: ['NL', 'BE'], language: 'nl', source: SRC3 },
  { site: 'kgw', retailer: 'Levis NL', countries: ['NL', 'BE'], language: 'nl', source: SRC3 },
  { site: 'wgw', retailer: 'Mexx DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'mgw', retailer: 'Mexx DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'wgw', retailer: 'Robell DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'wgw', retailer: 'Fred de la Bretoniere NL', countries: ['NL'], language: 'nl', source: SRC3 },
  { site: 'wgw', retailer: 'Stilettoschuhe DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'mgw', retailer: 'Stilettoschuhe DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'wgw', retailer: 'Cowboystiefel Shop DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'mgw', retailer: 'Cowboystiefel Shop DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'wgw', retailer: 'wunderwerk DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'mgw', retailer: 'wunderwerk DE', countries: ['DE'], language: 'de', source: SRC3 },
  { site: 'hgw', retailer: 'Dille Kamille BE', countries: ['BE'], language: 'nl', source: SRC3 },
  { site: 'kgw', retailer: 'Puzzle AT', countries: ['AT'], language: 'de', source: SRC3 }
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
