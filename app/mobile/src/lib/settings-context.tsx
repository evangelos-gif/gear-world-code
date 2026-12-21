import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import Constants from 'expo-constants';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { getAppConfig } from './api';
import { IPHONE_RULES } from './iphone-rules';
import {
  IOS_HIDDEN_RETAILERS, iosDeliveryCountry, isCountry, parseAppConfig, setClientPlatform, setClientVersion, setDeliveryCountry, setHiddenRetailers,
  type Country, type MegaStoresMap
} from './client';

// Version 1.0.2: the delivery country the person chose, and the Hub's file for the app (what to hide).
// Both are kept on the phone, so they also work in the background price check (src/lib/price-task.ts).
export const COUNTRY_KEY = 'gw-delivery-country';
export const CONFIG_KEY = 'gw-app-config';

setClientVersion(Constants.expoConfig?.version ?? '');
setClientPlatform(Platform.OS);

/**
 * Version 1.0.4: the iPhone never reads the Hub's file for the app (Apple's guideline 5.6 review of 7/12/2026); it uses
 * the list fixed in the build (IOS_HIDDEN_RETAILERS) and the app's own Mega Stores lists. Android and the web read it.
 */
export const READS_APP_CONFIG = !IPHONE_RULES;
if (!READS_APP_CONFIG) setHiddenRetailers(IOS_HIDDEN_RETAILERS);

/**
 * iPhone (from 1.0.4, owner 10/12/2026, "nothing hidden, as simple as possible"): the delivery country is one of
 * IOS_DELIVERY_COUNTRIES (1.0.7: the six countries of Google Play), chosen in Settings, never automatic; the Mega Stores
 * card is Android's, the iPhone has a plain bar (1.0.6).
 */
export const IPHONE_SET_COUNTRY = IPHONE_RULES;
export const SHOWS_MEGA_STORES = !IPHONE_RULES;
if (IPHONE_SET_COUNTRY) setDeliveryCountry(iosDeliveryCountry(null, phoneRegion()));

/** Puts the stored country and the last Hub file into effect; used at start and by the background task. */
export async function loadStoredSettings(): Promise<{ country: Country | ''; megaStores: MegaStoresMap }> {
  const [country, config] = await Promise.all([
    AsyncStorage.getItem(COUNTRY_KEY).catch(() => null),
    AsyncStorage.getItem(CONFIG_KEY).catch(() => null)
  ]);
  const code: Country | '' = IPHONE_SET_COUNTRY ? iosDeliveryCountry(country, phoneRegion()) : isCountry(country) ? country : '';
  setDeliveryCountry(code);
  // iPhone: the default of the first start is stored, so it stays the same if the phone's region changes later.
  if (IPHONE_SET_COUNTRY && code && country !== code) await AsyncStorage.setItem(COUNTRY_KEY, code).catch(() => undefined);
  if (!READS_APP_CONFIG) {
    setHiddenRetailers(IOS_HIDDEN_RETAILERS);
    return { country: code, megaStores: {} };
  }
  let megaStores: MegaStoresMap = {};
  if (config) {
    try {
      const parsed = parseAppConfig(JSON.parse(config));
      setHiddenRetailers(parsed.hiddenRetailers);
      megaStores = parsed.megaStores;
    } catch { /* a broken copy hides nothing */ }
  }
  return { country: code, megaStores };
}

type Settings = {
  ready: boolean;
  /** '' = automatic (where the phone is). */
  country: Country | '';
  setCountry: (code: Country | '') => void;
  /** The Mega Stores lists from the Hub's file for the app ({} until the Hub sends them: the app's own lists show). */
  megaStores: MegaStoresMap;
};

const Ctx = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [country, setCountryState] = useState<Country | ''>(() => (IPHONE_SET_COUNTRY ? iosDeliveryCountry(null, phoneRegion()) : ''));
  const [ready, setReady] = useState(false);
  const [megaStores, setMegaStores] = useState<MegaStoresMap>({});

  useEffect(() => {
    let alive = true;
    let fresh = false;
    loadStoredSettings()
      .then(stored => {
        if (!alive) return;
        setCountryState(stored.country);
        if (!fresh) setMegaStores(stored.megaStores);
      })
      .catch(() => undefined)
      .finally(() => { if (alive) setReady(true); });
    // The newest Hub file (not on the iPhone); without internet or before the Hub has one, the last copy (or nothing) stays.
    if (READS_APP_CONFIG) getAppConfig()
      .then(config => {
        setHiddenRetailers(config.hiddenRetailers);
        fresh = true;
        if (alive) setMegaStores(config.megaStores);
        return AsyncStorage.setItem(CONFIG_KEY, JSON.stringify({ hidden_retailers: config.hiddenRetailers, mega_stores: config.megaStores }));
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const setCountry = useCallback((chosen: Country | '') => {
    const code: Country | '' = IPHONE_SET_COUNTRY ? iosDeliveryCountry(chosen, phoneRegion()) : chosen;
    setDeliveryCountry(code);
    setCountryState(code);
    (code ? AsyncStorage.setItem(COUNTRY_KEY, code) : AsyncStorage.removeItem(COUNTRY_KEY)).catch(() => undefined);
  }, []);

  const value = useMemo<Settings>(() => ({ ready, country, setCountry, megaStores }), [ready, country, setCountry, megaStores]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): Settings {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSettings outside SettingsProvider');
  return v;
}

/** The country set on the phone (its region, e.g. "DE"), or '' when the phone does not say. */
export function phoneRegion(): string {
  try { return getLocales()[0]?.regionCode ?? ''; } catch { return ''; }
}
