import { useCallback, useEffect, useState } from 'react';

import { getPicks, type Picks } from './api';
import { rememberProducts } from './product-cache';
import { useSettings } from './settings-context';

// «Picked from N Gear Worlds» on Home (the Hub's new look, 7/12/2026, lessons L282). The Hub keeps its picks 3 hours
// per country and asks each site at most a few times a day, so the app reads them once when Home opens and again
// after 30 minutes or when the person pulls down to refresh. Nothing moves by itself (L35).
const FRESH_MS = 30 * 60 * 1000;
const EMPTY: Picks = { country: '', products: [], worlds: [] };
let cache: ({ at: number; chosen: string } & Picks) | null = null;
let pending: Promise<Picks> | null = null;

function fetchPicks(force: boolean, chosen: string): Promise<Picks> {
  if (!force && cache && cache.chosen === chosen && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache);
  if (!pending) {
    pending = getPicks()
      .then(p => { cache = { at: Date.now(), chosen, ...p }; rememberProducts(p.products); return p; })
      .catch(() => EMPTY)
      .finally(() => { pending = null; });
  }
  return pending;
}

export function usePicks() {
  const { country } = useSettings();
  const [picks, setPicks] = useState<Picks>(() => (cache && cache.chosen === country ? cache : EMPTY));
  const load = useCallback((force = false) => {
    fetchPicks(force, country).then(setPicks);
  }, [country]);
  // Read again when the delivery country changes in Settings (the Hub answers for where the phone is).
  useEffect(() => { load(false); }, [load]);
  return { picks, reload: () => load(true) };
}
