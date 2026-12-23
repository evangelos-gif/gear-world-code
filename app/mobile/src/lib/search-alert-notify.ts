import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { storedLocale, translate } from '@/i18n';
import type { LocaleCode } from '@/i18n/core';
import { searchAll } from './api';
import { deliveryCountry } from './client';
import { canNotify } from './notify';
import {
  notifyWords, parseSearchAlerts, runSearchAlerts, SEARCH_ALERTS_KEY, SEARCH_NOTIFY_PREFIX, serializeSearchAlerts, type SearchAlert
} from './search-alerts';

// «Ψάξε για μένα» / "Search for me" (owner 23/12/2026): local notifications only, like the price alerts (notify.ts) and
// «Θύμισέ μου» (remind-notify.ts). Made on the phone, never sent through a server: no push token is used here, and the
// list stays on the phone. The Gear World push of 1.0.9 is separate (push.ts) and never carries the saved searches.
// Nothing here asks for a permission: the question comes only when the person saves their first search
// (components/search-alert-save.tsx).
export const SEARCH_CHANNEL = 'search-alerts';

export async function readSearchAlerts(): Promise<SearchAlert[]> {
  try { return parseSearchAlerts(await AsyncStorage.getItem(SEARCH_ALERTS_KEY)); } catch { return []; }
}

export async function writeSearchAlerts(list: SearchAlert[]): Promise<void> {
  await AsyncStorage.setItem(SEARCH_ALERTS_KEY, serializeSearchAlerts(list)).catch(() => undefined);
}

/** The words of one notification: the search and how many are new; never a price, a discount or a retailer (L107). */
export function searchAlertContent(alert: SearchAlert, fresh: number, locale: LocaleCode): { title: string; body: string } {
  const w = notifyWords(alert, fresh);
  return { title: translate(locale, w.title, w.vars), body: translate(locale, w.body, w.vars) };
}

/** One notification for one saved search; the same identifier, so a newer one takes the place of an older one. */
async function showSearchAlert(alert: SearchAlert, fresh: number, locale: LocaleCode): Promise<void> {
  if (!(await canNotify())) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(SEARCH_CHANNEL, {
      name: translate(locale, 'searchAlertChannel'),
      importance: Notifications.AndroidImportance.DEFAULT
    }).catch(() => undefined);
  }
  await Notifications.scheduleNotificationAsync({
    identifier: `${SEARCH_NOTIFY_PREFIX}${alert.id}`,
    content: { ...searchAlertContent(alert, fresh, locale), data: { kind: 'search-alert', q: alert.query } },
    trigger: Platform.OS === 'android' ? { channelId: SEARCH_CHANNEL } : null
  });
}

/**
 * The background part, called by the price task (price-task.ts) after the stored settings are in effect: the same Hub
 * search as the search screen (delivery country, hidden retailers), one request per saved search, silent when offline.
 */
export async function checkSearchAlerts(): Promise<void> {
  let locale: LocaleCode | null = null;
  await runSearchAlerts({
    read: readSearchAlerts,
    write: writeSearchAlerts,
    search: query => searchAll(query, { once: true }),
    notify: async (alert, fresh) => {
      if (!locale) locale = await storedLocale();
      await showSearchAlert(alert, fresh, locale);
    },
    where: deliveryCountry()
  });
}
