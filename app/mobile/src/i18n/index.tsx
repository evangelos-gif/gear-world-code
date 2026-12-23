import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { APP_STRINGS, type AppKey } from './app-strings';
import { DEFAULT_LOCALE, fill, isLocale, lookup, pickLocale, type Dict, type LocaleCode } from './core';
import { FEATURE_STRINGS, type FeatureKey } from './feature-strings';
import { LOOK_STRINGS, type LookKey } from './look-strings';
import HUB from './hub-strings.json';
import { RELEASE_STRINGS, type ReleaseKey } from './release-strings';
import { REMIND_STRINGS, type RemindKey } from './remind-strings';
import { BLOG_STRINGS, type BlogKey } from './blog-strings';
import { UPDATE_STRINGS, type UpdateKey } from './update-strings';
import { SEARCH_ALERT_STRINGS, type SearchAlertKey } from './search-alert-strings';
import { PUSH_STRINGS, type PushKey } from './push-strings';
// Seasons, campaigns and deals: the Hub home page texts (hub-v2.js), copied so the app and the Hub say the same.
import SEASON from './season-strings.json';

const STORAGE_KEY = 'gw-language';

type HubEntry = (typeof HUB)['en-GB'];
type HubTextKey = { [K in keyof HubEntry]: HubEntry[K] extends string ? K : never }[keyof HubEntry];
type HubListKey = { [K in keyof HubEntry]: HubEntry[K] extends string[] ? K : never }[keyof HubEntry];
type SeasonKey = keyof (typeof SEASON)['en-GB'];
export type TextKey = AppKey | FeatureKey | ReleaseKey | LookKey | RemindKey | BlogKey | UpdateKey | SearchAlertKey | PushKey | HubTextKey | SeasonKey;

const DICTS: Record<string, Dict> = {};
for (const code of Object.keys(HUB)) {
  DICTS[code] = {
    ...(SEASON as Record<string, Dict>)[code], ...(HUB as Record<string, Dict>)[code], ...(APP_STRINGS[code] ?? {}), ...(FEATURE_STRINGS[code] ?? {}),
    ...(RELEASE_STRINGS[code] ?? {}), ...(LOOK_STRINGS[code] ?? {}), ...(REMIND_STRINGS[code] ?? {}),
    ...(BLOG_STRINGS[code] ?? {}), ...(UPDATE_STRINGS[code] ?? {}), ...(SEARCH_ALERT_STRINGS[code] ?? {}),
    ...(PUSH_STRINGS[code] ?? {})
  };
}

/** A text outside the screens (the background price check, 1.0.2). */
export function translate(locale: LocaleCode, key: TextKey, vars?: Record<string, string | number>): string {
  return fill(String(lookup(DICTS, locale, key)), vars);
}

/** The language the person chose in the app, else the phone's language (also in the background). */
export async function storedLocale(): Promise<LocaleCode> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch { /* storage not readable: the phone's language */ }
  return deviceLocale();
}

type I18n = {
  locale: LocaleCode;
  ready: boolean;
  setLocale: (code: LocaleCode) => void;
  t: (key: TextKey, vars?: Record<string, string | number>) => string;
  list: (key: HubListKey) => string[];
};

const Ctx = createContext<I18n | null>(null);

function deviceLocale(): LocaleCode {
  try {
    return pickLocale(getLocales().map(l => l.languageTag));
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(deviceLocale);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => { if (alive && isLocale(saved)) setLocaleState(saved); })
      .catch(() => undefined)
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);

  const value = useMemo<I18n>(() => ({
    locale,
    ready,
    setLocale: code => {
      setLocaleState(code);
      AsyncStorage.setItem(STORAGE_KEY, code).catch(() => undefined);
    },
    t: (key, vars) => fill(String(lookup(DICTS, locale, key)), vars),
    list: key => {
      const v = lookup(DICTS, locale, key);
      return Array.isArray(v) ? (v as string[]) : [];
    }
  }), [locale, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
