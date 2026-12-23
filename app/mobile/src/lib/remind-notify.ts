import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { translate } from '@/i18n';
import type { LocaleCode } from '@/i18n/core';
import { formatDay } from './format';
import { isoDay, nameDay } from './namedays';
import { canNotify } from './notify';
import { giftUrl, parseReminders, planReminders, REMIND_HOUR, REMIND_PREFIX, REMINDERS_KEY, today, type Planned, type Reminder } from './reminders';

// «Θύμισέ μου» / "Remind me" (owner 21/12/2026): local notifications only, like the price alerts (notify.ts). The phone
// itself shows them on the day it was given; nothing goes through a server, no push token is used here, and the list
// stays on the phone. The Gear World push of 1.0.9 is separate (push.ts) and never carries the reminders.
export const REMIND_CHANNEL = 'reminders';

export async function readReminders(): Promise<Reminder[]> {
  try { return parseReminders(await AsyncStorage.getItem(REMINDERS_KEY)); } catch { return []; }
}

export async function writeReminders(list: Reminder[]): Promise<void> {
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(list)).catch(() => undefined);
}

/** The words of one notification: never a price, never that Gear World sells anything (L107). */
export function reminderContent(p: Planned, locale: LocaleCode): { title: string; body: string } {
  const r = p.reminder;
  const date = formatDay(isoDay(p.event), locale);
  const kind = r.kind === 'nameday' ? 'Nameday' : r.kind === 'birthday' ? 'Birthday' : r.kind === 'anniversary' ? 'Anniversary' : 'Other';
  const title = translate(locale, `remind${p.soon ? 'Soon' : 'Today'}${kind}` as 'remindSoonNameday', { who: r.who, label: r.label ?? '' });
  const n = r.kind === 'nameday' ? nameDay(r.name) : null;
  const body = n
    ? translate(locale, 'remindBodyNameday', { name: locale === 'el-GR' ? n.el : `${n.el} (${n.lat})`, date })
    : translate(locale, 'remindBody', { date });
  return { title, body };
}

/**
 * Replaces the scheduled reminders of the app with those of `list` (the price alerts are not touched). Without the
 * permission nothing is scheduled; the list is kept, and the next call (app start, a change) schedules it.
 */
export async function scheduleReminders(list: Reminder[], locale: LocaleCode, country: string): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      if (n.identifier.startsWith(REMIND_PREFIX)) await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined);
    }
    if (!list.length || !(await canNotify())) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(REMIND_CHANNEL, {
        name: translate(locale, 'remindChannel'),
        importance: Notifications.AndroidImportance.DEFAULT
      }).catch(() => undefined);
    }
    const now = new Date();
    for (const p of planReminders(list, today(now), now.getHours())) {
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: { ...reminderContent(p, locale), data: { kind: 'reminder', url: giftUrl(p.reminder, country) } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(p.at.y, p.at.m - 1, p.at.d, REMIND_HOUR, 0, 0),
          ...(Platform.OS === 'android' ? { channelId: REMIND_CHANNEL } : {})
        }
      }).catch(() => undefined);
    }
  } catch {
    /* notifications not available here (the web preview): nothing to schedule */
  }
}
