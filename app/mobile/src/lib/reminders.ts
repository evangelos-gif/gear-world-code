// «Θύμισέ μου» / "Remind me" (owner 21/12/2026, chat 1 block ~15:20): up to 5 name days, birthdays, anniversaries or
// other days; the phone itself reminds 7 days before and on the day, in the morning. Plain logic, no React, tested with
// plain Node. What the person writes stays on the phone (AsyncStorage): nothing goes to our server.
import { addDays, compareDays, DORA_PAGES, isoDay, nameDay, nameDayIn, type Day } from './namedays.ts';

export type ReminderKind = 'nameday' | 'birthday' | 'anniversary' | 'other';
export const REMINDER_KINDS: readonly ReminderKind[] = ['nameday', 'birthday', 'anniversary', 'other'];

/** name: a NAME_DAYS id (name day only); label: the person's own words (other only); m, d: the day (not for a name day). */
export type Reminder = { id: string; kind: ReminderKind; who: string; name?: string; label?: string; m?: number; d?: number };

export const MAX_REMINDERS = 5;
export const WHO_MAX = 30;
export const LABEL_MAX = 40;
export const REMINDERS_KEY = 'gw-reminders-v1';
/** The hour of the morning (the phone's own time) the reminders come. */
export const REMIND_HOUR = 9;
export const DAYS_BEFORE = 7;
/** Every scheduled reminder's identifier starts with this, so they can be found and replaced without touching others. */
export const REMIND_PREFIX = 'gw-remind-';

/** One line of text: no line breaks, no control characters, no < >, at most `max` characters. */
export function cleanText(value: unknown, max: number): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

export function daysInMonth(m: number, year = 2024): number {
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

const isDay = (m: unknown, d: unknown): boolean =>
  Number.isInteger(m) && Number.isInteger(d) && (m as number) >= 1 && (m as number) <= 12 && (d as number) >= 1 && (d as number) <= daysInMonth(m as number);

/** A stored or typed reminder, checked; null when something is missing or wrong. */
export function validReminder(x: unknown): Reminder | null {
  if (!x || typeof x !== 'object') return null;
  const r = x as Record<string, unknown>;
  const id = typeof r.id === 'string' && /^[a-z0-9]{4,24}$/.test(r.id) ? r.id : '';
  const kind = REMINDER_KINDS.includes(r.kind as ReminderKind) ? (r.kind as ReminderKind) : null;
  const who = cleanText(r.who, WHO_MAX);
  if (!id || !kind || !who) return null;
  if (kind === 'nameday') {
    const n = nameDay(r.name);
    return n ? { id, kind, who, name: n.id } : null;
  }
  if (!isDay(r.m, r.d)) return null;
  const base = { id, kind, who, m: r.m as number, d: r.d as number };
  if (kind !== 'other') return base;
  const label = cleanText(r.label, LABEL_MAX);
  return label ? { ...base, label } : null;
}

/** The stored list: only good reminders, each id once, at most 5. */
export function parseReminders(raw: string | null | undefined): Reminder[] {
  let list: unknown;
  try { list = JSON.parse(raw || '[]'); } catch { return []; }
  if (!Array.isArray(list)) return [];
  const out: Reminder[] = [];
  for (const x of list) {
    const r = validReminder(x);
    if (r && !out.some(o => o.id === r.id)) out.push(r);
    if (out.length >= MAX_REMINDERS) break;
  }
  return out;
}

export function newReminderId(now = Date.now(), random = Math.random()): string {
  return `${now.toString(36)}${Math.floor(random * 36 ** 4).toString(36).padStart(4, '0')}`.slice(0, 24);
}

/** The day of a reminder in a year (29 February is 28 February when the year has no 29th). */
export function eventDay(r: Reminder, year: number): Day | null {
  if (r.kind === 'nameday') {
    const n = nameDay(r.name);
    return n ? nameDayIn(n, year) : null;
  }
  if (!r.m || !r.d) return null;
  return { y: year, m: r.m, d: Math.min(r.d, daysInMonth(r.m, year)) };
}

/** The next time the day comes: today counts. */
export function nextEvent(r: Reminder, today: Day): Day | null {
  const now = eventDay(r, today.y);
  if (!now) return null;
  return compareDays(now, today) >= 0 ? now : eventDay(r, today.y + 1);
}

export type Planned = { id: string; reminder: Reminder; event: Day; at: Day; soon: boolean };

/**
 * The notifications to schedule now: for each reminder, its next two days, each 7 days before and on the day, at
 * REMIND_HOUR; only those still to come (today only before REMIND_HOUR). Two years ahead, so a phone that does not
 * open the app for a year is still reminded; the app plans again whenever it opens or the list changes.
 */
export function planReminders(list: readonly Reminder[], today: Day, hour: number): Planned[] {
  const out: Planned[] = [];
  const toCome = (at: Day) => { const c = compareDays(at, today); return c > 0 || (c === 0 && hour < REMIND_HOUR); };
  for (const r of list.slice(0, MAX_REMINDERS)) {
    const first = nextEvent(r, today);
    if (!first) continue;
    const second = eventDay(r, first.y + 1);
    for (const event of second ? [first, second] : [first]) {
      for (const soon of [true, false]) {
        const at = soon ? addDays(event, -DAYS_BEFORE) : event;
        if (toCome(at)) out.push({ id: `${REMIND_PREFIX}${r.id}-${isoDay(event)}-${soon ? DAYS_BEFORE : 0}`, reminder: r, event, at, soon });
      }
    }
  }
  return out;
}

const UTM = 'utm_source=app&utm_medium=reminder';

/**
 * Where a tap on the notification goes, in the phone's browser: for a name day with its own page, and a person in
 * Greece or Cyprus, https://gearworld.gr/dora/<name>/; otherwise the gift ideas of the home page (#gifts), of
 * gearworld.gr for Greece and Cyprus, of gearworldhub.com for the other countries.
 */
export function giftUrl(r: Reminder, country: string): string {
  const greek = country === 'GR' || country === 'CY';
  const dora = r.kind === 'nameday' ? nameDay(r.name)?.dora : undefined;
  if (greek && dora && DORA_PAGES.includes(dora)) return `https://gearworld.gr/dora/${dora}/?${UTM}`;
  return `${greek ? 'https://gearworld.gr' : 'https://gearworldhub.com'}/?${UTM}#gifts`;
}

/** Only our own pages open from a reminder. */
export function isReminderUrl(url: unknown): url is string {
  return typeof url === 'string' && /^https:\/\/(gearworld\.gr|gearworldhub\.com)\/(dora\/[a-z][a-z0-9-]{1,40}\/)?\?utm_source=app&utm_medium=reminder(#gifts)?$/.test(url);
}

/** The phone's own day. */
export function today(d = new Date()): Day {
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}
