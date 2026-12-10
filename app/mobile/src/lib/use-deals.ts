import { useCallback, useEffect, useState } from 'react';

import { getDealsData } from './api';
import { IPHONE_RULES } from './iphone-rules';
import { IOS_SEASONS_ON, parseDeals, parseSeasonsOn, SEASONS_ON_DEFAULT, type Deal, type SeasonsOn } from './seasons';

// The Hub's deals, read once and shared by the home screen and the world screens (read again after 10 minutes,
// or when the person pulls down to refresh the home screen).
const FRESH_MS = 10 * 60 * 1000;
// The same file carries the Hub's season switches ("seasons_on"), so a season opens in the app when the owner opens
// it on the Hub; without them the app keeps its own copy of the Hub's switches (lessons L107).
// Version 1.0.4: the iPhone does not read those switches (Apple's guideline 5.6 review of 7/12/2026), and has no season
// on at all (IOS_SEASONS_ON, owner 10/12/2026): Home shows one picture that never changes with the date.
type DealsData = { deals: Deal[]; seasonsOn: SeasonsOn };
const READS_SEASON_SWITCHES = !IPHONE_RULES;
const OWN_SEASONS = READS_SEASON_SWITCHES ? SEASONS_ON_DEFAULT : IOS_SEASONS_ON;
// iPhone 1.0.4 (owner 10/12/2026, Apple-reviewer pass): no "Codes and campaigns" at all, so the app never reads the
// Hub's deals file there; nothing on the iPhone appears or disappears with a retailer's dates.
const READS_DEALS = !IPHONE_RULES;
const NO_DEALS: DealsData = { deals: [], seasonsOn: IOS_SEASONS_ON };
let cache: ({ at: number } & DealsData) | null = null;
let pending: Promise<DealsData> | null = null;

function fetchDeals(force: boolean): Promise<DealsData> {
  if (!READS_DEALS) return Promise.resolve(NO_DEALS);
  if (!force && cache && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache);
  if (!pending) {
    pending = getDealsData()
      .then(data => { const d = { deals: parseDeals(data), seasonsOn: READS_SEASON_SWITCHES ? parseSeasonsOn(data) : OWN_SEASONS }; cache = { at: Date.now(), ...d }; return d; })
      .catch(() => cache ?? { deals: [], seasonsOn: OWN_SEASONS })
      .finally(() => { pending = null; });
  }
  return pending;
}

export function useDeals() {
  const [deals, setDeals] = useState<Deal[]>(() => cache?.deals ?? []);
  const [seasonsOn, setSeasonsOn] = useState<SeasonsOn>(() => cache?.seasonsOn ?? OWN_SEASONS);
  const [loaded, setLoaded] = useState(cache !== null);
  const load = useCallback((force = false) => {
    fetchDeals(force).then(d => { setDeals(d.deals); setSeasonsOn(d.seasonsOn); setLoaded(true); });
  }, []);
  useEffect(() => { load(false); }, [load]);
  return { deals, seasonsOn, loaded, reload: () => load(true) };
}
