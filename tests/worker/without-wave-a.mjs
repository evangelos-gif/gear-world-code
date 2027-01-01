// A site's config as it was before the Priority A lines (L234, sites/_shared/wave-a.js), for the tests that use a real
// site as the example of an engine rule (AGW: "nobody ships to the US there", WGW: a collection walked in one statement).
// tests/worker/wave-a.test.mjs checks the lines themselves on the real configs.
import { WAVE_A } from '../../sites/_shared/wave-a.js';
import { WAVE_C, WAVE_C_B } from '../../sites/_shared/wave-c.js';
import { WAVE_D } from '../../sites/_shared/wave-d.js';
import { WAVE_E } from '../../sites/_shared/wave-e.js';
import { WAVE_F } from '../../sites/_shared/wave-f.js';
import { WAVE_G } from '../../sites/_shared/wave-g.js';
import { WAVE_H } from '../../sites/_shared/wave-h.js';
import { WAVE_J } from '../../sites/_shared/wave-j.js';
import { WAVE_K } from '../../sites/_shared/wave-k.js';
import { WAVE_L } from '../../sites/_shared/wave-l.js';
import { WAVE_M } from '../../sites/_shared/wave-m.js';

export function withoutWaveA(code, site) {
  const names = new Set([...WAVE_A, ...WAVE_C, ...WAVE_C_B, ...WAVE_D, ...WAVE_E, ...WAVE_F, ...WAVE_G, ...WAVE_H, ...WAVE_J, ...WAVE_K, ...WAVE_L, ...WAVE_M].filter(e => e.site === code).map(e => e.retailer));
  if (!names.size || !site.deliversTo) return site;
  const keep = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !names.has(k)));
  const d = site.deliversTo;
  return { ...site, deliversTo: { ...d, retailers: keep(d.retailers), ...(d.languages ? { languages: keep(d.languages) } : {}) } };
}
