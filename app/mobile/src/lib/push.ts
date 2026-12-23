import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { getCalendars } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { storedLocale, translate } from '@/i18n';
import type { LocaleCode } from '@/i18n/core';
import { clientHeaders, deliveryCountry } from './client';
import {
  acceptedOnCard, cardAnswerAfter, cardWanted, hubAccepted, parseCardAnswer, parsePushState, PUSH_CARD_KEY, PUSH_CHANNELS, PUSH_KEY,
  pushCountry, serializePushState, switchedOn, syncPush, withTopic, type CardAnswer, type PushContext, type PushState, type PushTopic
} from './push-core';
import { phoneRegion } from './settings-context';

// «Ειδοποιήσεις Gear World» (owner 23/12/2026, version 1.0.9): the phone's side of the push messages; the rules are in
// push-core.ts. This is the only file that asks for a push token (getDevicePushTokenAsync, getExpoPushTokenAsync,
// addPushTokenListener), and only while the switch is on. The permission is asked only by turnPushOn: from the yes of
// the one-time card on Home (components/push-card.tsx) or from the switch in Settings, each after its consent words. The local notifications (notify.ts, remind-notify.ts,
// search-alert-notify.ts) stay as they are.

/** A request to the Hub waits at most this long; then it counts as "not yet" (next start). */
const POST_TIMEOUT_MS = 10_000;
/** Getting a token (Google or Apple, then Expo) waits at most this long. */
const TOKEN_TIMEOUT_MS = 20_000;

/** What the screens know better than the stored copy: the language and the delivery country just chosen. */
export type PushHint = { locale?: LocaleCode; country?: string };

export async function readPush(): Promise<PushState> {
  try { return parsePushState(await AsyncStorage.getItem(PUSH_KEY)); } catch { return parsePushState(null); }
}

async function writePush(s: PushState): Promise<void> {
  await AsyncStorage.setItem(PUSH_KEY, serializePushState(s)).catch(() => undefined);
}

export async function readCardAnswer(): Promise<CardAnswer> {
  try { return parseCardAnswer(await AsyncStorage.getItem(PUSH_CARD_KEY)); } catch { return ''; }
}

/** The first answer is kept (the card's, or the first use of the Settings switch): the card never comes back. */
async function answerCard(on: boolean): Promise<void> {
  const now = await readCardAnswer();
  const next = cardAnswerAfter(now, on);
  if (next !== now) await AsyncStorage.setItem(PUSH_CARD_KEY, next).catch(() => undefined);
}

/** The store screenshots build (EXPO_PUBLIC_STORE_SHOTS=1) never shows the card. */
const STORE_SHOTS = process.env.EXPO_PUBLIC_STORE_SHOTS === '1';

/** The one-time card on Home: only while it was never answered and the switch is off (reads only, asks nothing). */
export async function pushCardWanted(): Promise<boolean> {
  if (!pushAvailable()) return false;
  const [answer, state] = await Promise.all([readCardAnswer(), readPush()]);
  return cardWanted(answer, state, true, STORE_SHOTS);
}

/** Push needs a store or test build: not the web preview, not Expo Go (it has no push on Android since SDK 53). */
export function pushAvailable(): boolean {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return false;
  try { return !isRunningInExpoGo(); } catch { return false; }
}

/** The app's Expo project, from its config (added on the PC by gw-app-dev, never written in the code). */
function projectId(): string {
  const id = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return typeof id === 'string' ? id : '';
}

/**
 * The two Android channels of the push messages, named in the app's language. Made before the permission question and
 * before a token, so Android 13+ can ask, and every message has its channel. The local channels are not touched.
 */
export async function ensurePushChannels(locale: LocaleCode): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(PUSH_CHANNELS.topics, {
    name: translate(locale, 'pushChannelTopics'),
    importance: Notifications.AndroidImportance.DEFAULT
  }).catch(() => undefined);
  // Campaigns are quieter: no sound and no pop-up; the person can change it in the phone's settings.
  await Notifications.setNotificationChannelAsync(PUSH_CHANNELS.campaigns, {
    name: translate(locale, 'pushChannelCampaigns'),
    importance: Notifications.AndroidImportance.LOW
  }).catch(() => undefined);
}

export type PushPermission = { granted: boolean; canAskAgain: boolean };

/** The notification permission as it is now; never asks. */
export async function pushPermission(): Promise<PushPermission> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return { granted: p.granted, canAskAgain: p.canAskAgain };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); });
  });
}

const deviceData = (t: Notifications.DevicePushToken | null): string =>
  !t ? '' : typeof t.data === 'string' ? t.data : JSON.stringify(t.data ?? '');

// The token of this start: got once per start (compared with the stored one in syncPush), again only when the phone
// says it has a new one (addPushTokenListener).
let sessionToken = '';
let lastDevice = '';
let newDevice: Notifications.DevicePushToken | null = null;

async function expoToken(): Promise<string> {
  if (sessionToken) return sessionToken;
  const id = projectId();
  if (!id) throw new Error('no Expo project in the app config');
  const device = newDevice ?? await Notifications.getDevicePushTokenAsync();
  newDevice = null;
  lastDevice = deviceData(device);
  const t = await Notifications.getExpoPushTokenAsync({ projectId: id, devicePushToken: device });
  sessionToken = t.data;
  return sessionToken;
}

/** The phone's time zone, e.g. "Europe/London" (the Hub sends at a good hour), or ''. */
function phoneTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) return tz;
  } catch { /* below */ }
  try { return getCalendars()[0]?.timeZone ?? ''; } catch { return ''; }
}

async function pushContext(hint: PushHint): Promise<PushContext> {
  return {
    platform: Platform.OS,
    // The language the app uses (the stored choice, else the phone's), and the country chosen in the app.
    locale: hint.locale ?? await storedLocale(),
    country: pushCountry(hint.country !== undefined ? hint.country : deliveryCountry(), phoneRegion()),
    timeZone: phoneTimeZone(),
    appVersion: Constants.expoConfig?.version ?? ''
  };
}

/** One POST to the Hub; true only when it answered 2xx JSON with "ok": true. Never asks again by itself. */
async function postHub(url: string, body: object): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), POST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...clientHeaders() },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    return hubAccepted(res.status, await res.text().catch(() => ''));
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// One change at a time: a sync, a switch or a topic never overwrites another one half way.
let chain: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task);
  chain = run.catch(() => undefined);
  return run;
}

/** Whether notifications were allowed at the last sync (null = not looked at yet), to notice a change in phone settings. */
let lastAllowed: boolean | null = null;

async function syncOnce(hint: PushHint): Promise<PushState> {
  if (!pushAvailable()) return readPush();
  try {
    return await syncPush({
      read: readPush,
      write: writePush,
      allowed: async () => { lastAllowed = (await pushPermission()).granted; return lastAllowed; },
      token: async () => {
        await ensurePushChannels(hint.locale ?? await storedLocale());
        return withTimeout(expoToken(), TOKEN_TIMEOUT_MS);
      },
      post: postHub,
      stopTokenRefresh: async () => {
        // getExpoPushTokenAsync turned on Expo's token refresh at every start; off again, so after switching off the
        // app never asks Google or Apple for a token (the next getExpoPushTokenAsync, after switching on, turns it on).
        sessionToken = '';
        await Notifications.setAutoServerRegistrationEnabledAsync(false).catch(() => undefined);
      },
      context: () => pushContext(hint),
      now: () => Date.now()
    });
  } catch {
    return readPush();
  }
}

/** Brings the Hub in line with the switch, once (see syncPush). At start, and after every change. */
export function syncPushNow(hint: PushHint = {}): Promise<PushState> {
  return enqueue(() => syncOnce(hint));
}

/** A change made in Settings: `state` at once (stored), `synced` once the Hub was told (or will be at the next start). */
export type PushChange = { state: PushState; synced: Promise<PushState> };

async function change(fn: (s: PushState) => PushState, hint: PushHint): Promise<PushChange> {
  const state = await enqueue(async () => {
    const next = fn(await readPush());
    await writePush(next);
    return next;
  });
  return { state, synced: syncPushNow(hint) };
}

/**
 * The yes of the card (with the topics left on it) or the switch in Settings turned on: the channels first, then the
 * phone's question (asked here only, once, if it was never answered; Android below 13 has none), then the token and the
 * Hub. The switch stays on when the person says no to the phone: then the card and Settings show that notifications are
 * off on this phone, with the button to its settings.
 */
export async function turnPushOn(
  hint: PushHint & { locale: LocaleCode }, cardTopics?: readonly PushTopic[]
): Promise<PushChange & { permission: PushPermission }> {
  await answerCard(true);
  await ensurePushChannels(hint.locale);
  let permission = await pushPermission();
  if (!permission.granted && permission.canAskAgain) {
    try {
      const asked = await Notifications.requestPermissionsAsync();
      permission = { granted: asked.granted, canAskAgain: asked.canAskAgain };
    } catch { /* stays as it was */ }
  }
  return { ...(await change(s => (cardTopics ? acceptedOnCard(s, cardTopics) : switchedOn(s)), hint)), permission };
}

/**
 * «Όχι τώρα» on the card (or closing it), or the switch turned off: the switch stays off, the card never comes back by
 * itself, the Hub is asked to forget this phone and the token is dropped (if there was one).
 */
export async function turnPushOff(hint: PushHint): Promise<PushChange> {
  await answerCard(false);
  return change(s => ({ ...s, on: false }), hint);
}

export function setPushTopic(topic: PushTopic, on: boolean, hint: PushHint): Promise<PushChange> {
  return change(s => ({ ...s, topics: withTopic(s.topics, topic, on) }), hint);
}

/**
 * Registers again when the phone gets a new token from Google or Apple, and when notifications were turned on or off in
 * the phone's settings. Only reacts to those events; never asks for a token itself, so it cannot loop.
 */
export function watchPush(hint: () => PushHint): () => void {
  if (!pushAvailable()) return () => undefined;
  const subs: { remove: () => void }[] = [];
  try {
    subs.push(Notifications.addPushTokenListener(device => {
      void enqueue(async () => {
        // The phone tells this also for the token the app just asked for: then nothing is new.
        if (!deviceData(device) || deviceData(device) === lastDevice) return;
        const s = await readPush();
        if (!s.on) return;
        newDevice = device;
        sessionToken = '';
      }).then(() => (newDevice ? syncPushNow(hint()) : undefined));
    }));
  } catch { /* no push here */ }
  try {
    subs.push(AppState.addEventListener('change', now => {
      if (now !== 'active' || lastAllowed === null) return;
      void pushPermission().then(p => { if (p.granted !== lastAllowed) void syncPushNow(hint()); });
    }));
  } catch { /* none */ }
  return () => { for (const s of subs) s.remove(); };
}
