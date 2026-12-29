// Wave L1 (chat 3, 29 Dec 2026, lessons L393): the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει
// τίποτα που να το έχουμε και να μην το έχει βάλει στα sites». The delivery lines of the shops outside the UK, in the same form as
// WAVE_K (./wave-k.js), spread by waveDelivery(code) of ./wave-a.js. The countries are the Awin feed list's region (report of
// 29 Dec 2026 14:25), one country each; a feed in US dollars = the US only. The lines go live with ALL UPDATES BEFORE the
// import (L165, L194). The UK shops of the wave (Easylife, Rit Concept, Emma UK, And Keep, EcoFlow UK, Estella Bartlett, Oxygen
// Clothing) need no line: the sites' default is GB.
const SRC = 'chat 3, 29 Dec 2026 (wave L1: Awin downloads of 29 Dec 2026 14:25)';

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
  { site: 'tgw', retailer: 'Power Queen US', countries: ['US'], source: SRC },
  { site: 'pgw', retailer: 'Yuplay US', countries: ['US'], source: SRC },
  { site: 'cgw', retailer: 'scheppach DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'ggw', retailer: 'scheppach DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'HANRO DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'mgw', retailer: 'HANRO DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'BrillenPlatz DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'Stylevana DE', countries: ['DE'], language: 'de', source: SRC },
  { site: 'wgw', retailer: 'Vooglam US', countries: ['US'], source: SRC }
].map(e => Object.freeze({ ...e, countries: Object.freeze([...e.countries]) })));
