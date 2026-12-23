import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { I18nProvider, useI18n } from '@/i18n';
// The background price check must be defined when the app's code loads (version 1.0.2).
import '@/lib/price-task';
import { SavedProvider } from '@/lib/saved-context';
import { newestCodeOnFirstStart } from '@/lib/first-start-update';
import { isReminderUrl } from '@/lib/reminders';
import { markScreenShown } from '@/lib/screen-shown';
import { openInBrowser } from '@/lib/open';
import { syncPushNow, watchPush, type PushHint } from '@/lib/push';
import { pushTarget, type PushTarget } from '@/lib/push-core';
import { readReminders, scheduleReminders } from '@/lib/remind-notify';
import { isAlertQuery } from '@/lib/search-alerts';
import { phoneRegion, SettingsProvider, useSettings } from '@/lib/settings-context';
import { ThemeProvider, useTheme } from '@/lib/theme-context';
import { useWorlds, WorldsProvider } from '@/lib/worlds-context';
import { useColors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function HideSplashWhenReady({ children }: { children: ReactNode }) {
  const { ready } = useI18n();
  // The chosen theme is read first, so a light-theme phone never sees the dark screens flash (1.0.3).
  const theme = useTheme();
  // The stored delivery country is read before the first screen shows, so the first reads use it (1.0.4).
  const settings = useSettings();
  // On the first start after installing, the newest code is fetched first (at most 6 s; every other start: at once).
  const [codeReady, setCodeReady] = useState(false);
  useEffect(() => {
    newestCodeOnFirstStart(Updates, __DEV__).catch(() => false).finally(() => setCodeReady(true));
  }, []);
  useEffect(() => {
    if (ready && theme.ready && settings.ready && codeReady) SplashScreen.hideAsync().catch(() => undefined).finally(markScreenShown);
  }, [ready, theme.ready, settings.ready, codeReady]);
  return <>{children}</>;
}

/** The screens, on the chosen theme's background. The status bar sits on the dark strip in both themes. */
function Screens() {
  const C = useColors();
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }} />
    </>
  );
}

/** A tapped push message: one of the app's screens, our own website in the browser, or Home (push-core.ts). */
function openPushTarget(t: PushTarget) {
  switch (t.kind) {
    case 'search': router.push({ pathname: '/search', params: { q: t.q } }); return;
    case 'world': router.push({ pathname: '/world/[key]', params: t.category ? { key: t.key, category: t.category } : { key: t.key } }); return;
    case 'screen': router.push(t.pathname); return;
    case 'url': void openInBrowser(t.url); return;
    default: router.navigate('/');
  }
}

/**
 * A tapped price alert opens its saved product (also when the tap started the app). A tapped «Θύμισέ μου» reminder
 * (21/12/2026) opens its gift ideas, our own page only, in the phone's browser. A tapped «Ψάξε για μένα» notification
 * (23/12/2026) opens the app's search screen for its words. A tapped Gear World push message (1.0.9, data.kind 'push')
 * opens data.path when it is one of the app's screens, else data.url only when it is https on our own websites and not
 * /out/ or /go/, else Home: never a retailer's link.
 */
function OpenFromNotification() {
  const { worlds } = useWorlds();
  // The sites of the Hub's list, so a new site's pages can be opened too (the 13 known ones always can).
  const domains = useRef<string[]>([]);
  useEffect(() => { domains.current = worlds.map(w => w.domain); }, [worlds]);
  useEffect(() => {
    const open = (n: Notifications.Notification) => {
      const data = n.request.content.data;
      if (data?.kind === 'push') {
        openPushTarget(pushTarget(data, domains.current));
        return;
      }
      if (data?.kind === 'reminder') {
        if (isReminderUrl(data.url)) void openInBrowser(data.url);
        return;
      }
      if (data?.kind === 'search-alert') {
        if (isAlertQuery(data.q)) router.push({ pathname: '/search', params: { q: data.q } });
        return;
      }
      const key = data?.key;
      if (typeof key === 'string' && /^[A-Z]{3}:[0-9A-Za-z_-]{1,40}$/.test(key)) router.push({ pathname: '/product', params: { key } });
    };
    // Never stops the app: where notifications are not available (the web preview), nothing opens from one.
    try {
      const last = Notifications.getLastNotificationResponse();
      if (last?.notification) open(last.notification);
    } catch { /* no notifications here */ }
    let sub: { remove: () => void } | null = null;
    try { sub = Notifications.addNotificationResponseReceivedListener(r => open(r.notification)); } catch { /* none */ }
    return () => sub?.remove();
  }, []);
  return null;
}

/**
 * «Θύμισέ μου»: the reminders are planned again at every start and when the language or the delivery country changes,
 * so the next two years are always there and the words and pages follow the settings. Never asks for a permission.
 */
function PlanReminders() {
  const { locale, ready } = useI18n();
  const { country, ready: settingsReady } = useSettings();
  useEffect(() => {
    if (!ready || !settingsReady) return;
    readReminders().then(list => scheduleReminders(list, locale, country || phoneRegion())).catch(() => undefined);
  }, [locale, country, ready, settingsReady]);
  return null;
}

/**
 * Gear World push (1.0.9): at every start, and when the language or the delivery country changes, the Hub hears what
 * changed, only while the switch in Settings is on (push.ts). Never asks for a permission; quiet when the Hub is not
 * there yet. Also registers a new token from the phone.
 */
function SyncPush() {
  const { locale, ready } = useI18n();
  const { country, ready: settingsReady } = useSettings();
  const hint = useRef<PushHint>({});
  useEffect(() => { hint.current = { locale, country }; }, [locale, country]);
  useEffect(() => watchPush(() => hint.current), []);
  useEffect(() => {
    if (!ready || !settingsReady) return;
    void syncPushNow({ locale, country });
  }, [locale, country, ready, settingsReady]);
  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <SettingsProvider>
            <WorldsProvider>
              <SavedProvider>
                <HideSplashWhenReady>
                  <Screens />
                  <OpenFromNotification />
                  <PlanReminders />
                  <SyncPush />
                </HideSplashWhenReady>
              </SavedProvider>
            </WorldsProvider>
          </SettingsProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
