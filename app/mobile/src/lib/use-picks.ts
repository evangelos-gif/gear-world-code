import { useCallback, useEffect, useRef, useState } from 'react';

import { getPicks, type Picks } from './api';
import { rememberProducts } from './product-cache';
import { useSettings } from './settings-context';

// «Picked from N Gear Worlds» on Home (the Hub's new look, 7/12/2026, lessons L282). The Hub keeps its picks 3 hours
// per country and asks each site at most a few times a day, so the app reads them once when Home opens and again
// after 30 minutes or when the person pulls down to refresh. Nothing moves by itself (L35).
const FRESH_MS = 30 * 60 * 1000;
const EMPTY: Picks = { country: '', products: [], worlds: [] };
let cache: ({ at: number; chosen: string } & Picks) | null = null;
let pending: { chosen: string; promise: Promise<Picks> } | null = null;

function fetchPicks(force: boolean, chosen: string): Promise<Picks> {
  if (!force && cache && cache.chosen === chosen && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache);
  // One read at a time per delivery country: a country changed in Settings while a read is on its way gets its own.
  if (!pending || pending.chosen !== chosen) {
    const promise: Promise<Picks> = getPicks()
      .then(p => { cache = { at: Date.now(), chosen, ...p }; rememberProducts(p.products); return p; })
      .catch(() => EMPTY)
      .finally(() => { if (pending && pending.promise === promise) pending = null; });
    pending = { chosen, promise };
  }
  return pending.promise;
}

export function usePicks() {
  const { country } = useSettings();
  const [picks, setPicks] = useState<Picks>(() => (cache && cache.chosen === country ? cache : EMPTY));
  // An answer for an older delivery country (changed while a read was on its way) never replaces the newer one.
  const current = useRef(country);
  current.current = country;
  const load = useCallback((force = false) => {
    fetchPicks(force, country).then(p => { if (current.current === country) setPicks(p); });
  }, [country]);
  // Read again when the delivery country changes in Settings (it goes to the Hub as ?country=).
  useEffect(() => { load(false); }, [load]);
  return { picks, reload: () => load(true) };
}
