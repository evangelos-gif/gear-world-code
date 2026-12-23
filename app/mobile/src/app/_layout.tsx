import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useEffect, useState, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { I18nProvider, useI18n } from '@/i18n';
// The background price check must be defined when the app's code loads (version 1.0.2).
import '@/lib/price-task';
import { SavedProvider } from '@/lib/saved-context';
import { newestCodeOnFirstStart } from '@/lib/first-start-update';
import { isReminderUrl } from '@/lib/reminders';
import { openInBrowser } from '@/lib/open';
import { readReminders, scheduleReminders } from '@/lib/remind-notify';
import { isAlertQuery } from '@/lib/search-alerts';
import { phoneRegion, SettingsProvider, useSettings } from '@/lib/settings-context';
import { ThemeProvider, useTheme } from '@/lib/theme-context';
import { WorldsProvider } from '@/lib/worlds-context';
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
    if (ready && theme.ready && settings.ready && codeReady) SplashScreen.hideAsync().catch(() => undefined);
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

/**
 * A tapped price alert opens its saved product (also when the tap started the app). A tapped «Θύμισέ μου» reminder
 * (21/12/2026) opens its gift ideas, our own page only, in the phone's browser. A tapped «Ψάξε για μένα» notification
 * (23/12/2026) opens the app's search screen for its words.
 */
function OpenFromNotification() {
  useEffect(() => {
    const open = (n: Notifications.Notification) => {
      const data = n.request.content.data;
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
                </HideSplashWhenReady>
              </SavedProvider>
            </WorldsProvider>
          </SettingsProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
