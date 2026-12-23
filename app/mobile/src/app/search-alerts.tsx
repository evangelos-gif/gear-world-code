import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Screen, TopBar, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { formatDay, formatPrice } from '@/lib/format';
import { canNotify } from '@/lib/notify';
import { localDay, syncBackgroundFromStore } from '@/lib/price-task';
import { readSearchAlerts, writeSearchAlerts } from '@/lib/search-alert-notify';
import { MAX_SEARCH_ALERTS, removeAlert, type SearchAlert } from '@/lib/search-alerts';
import { MAX_WIDTH, R, S, themed, useColors } from '@/theme';

// «Ψάξε για μένα» / "Search for me" (owner 23/12/2026): the saved searches, kept on the phone only. A search is saved from
// the search results («Ψάξε για μένα» under the number of products); here it can be opened or deleted. Nothing is asked
// here: the notification permission comes only with the first saved search.
export default function SearchAlertsScreen() {
  const { t, locale } = useI18n();
  const s = useS();
  const C = useColors();
  const [list, setList] = useState<SearchAlert[] | null>(null);
  const [allowed, setAllowed] = useState(true);

  // Read again each time the screen shows (a search may have been saved meanwhile, or notifications turned on).
  useFocusEffect(useCallback(() => {
    let live = true;
    readSearchAlerts().then(l => { if (live) setList(l); });
    canNotify().then(ok => { if (live) setAllowed(ok); });
    return () => { live = false; };
  }, []));

  const store = useCallback(async (next: SearchAlert[]) => {
    setList(next);
    await writeSearchAlerts(next);
    // The one background task stops when no price alert and no saved search is left.
    await syncBackgroundFromStore();
  }, []);

  const remove = (a: SearchAlert) => {
    Alert.alert(t('searchAlertDeleteAsk'), a.query, [
      { text: t('searchAlertCancel'), style: 'cancel' },
      {
        text: t('searchAlertDelete'), style: 'destructive',
        onPress: () => { void readSearchAlerts().then(now => store(removeAlert(now, a.id))); }
      }
    ]);
  };

  const checked = (a: SearchAlert) => (a.checkedAt > 0
    ? t('searchAlertChecked', { date: formatDay(localDay(new Date(a.checkedAt)), locale) })
    : t('searchAlertNotYet'));

  return (
    <Screen bottom>
      <TopBar title={t('searchAlertTitle')} />
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.inner}>
          <Txt>{t('searchAlertIntro')}</Txt>
          <View style={s.privacy}>
            <Ionicons name="phone-portrait-outline" size={18} color={C.muted} />
            <Txt v="small" style={s.flex}>{t('searchAlertPrivacy')}</Txt>
          </View>

          {!allowed && list?.length ? (
            <View style={s.card}>
              <Txt>{t('alertsOff')}</Txt>
              <Button kind="secondary" icon="settings-outline" label={t('openSettings')} onPress={() => { void Linking.openSettings(); }} />
            </View>
          ) : null}

          {list && list.length === 0 ? <Txt v="muted">{t('searchAlertNoneYet')}</Txt> : null}
          {(list ?? []).map(a => (
            <View key={a.id} style={s.card}>
              <View style={s.row}>
                <Ionicons name="search-outline" size={22} color={C.gold} />
                <View style={s.flex}>
                  <Txt style={s.bold}>{a.query}</Txt>
                  <Txt v="small" style={s.text}>
                    {a.max !== null ? t('searchAlertUpTo', { price: formatPrice(a.max, a.currency, locale) }) : t('searchAlertNoLimit')}
                  </Txt>
                  <Txt v="small">{checked(a)}</Txt>
                </View>
              </View>
              <View style={s.actions}>
                <Button kind="secondary" icon="search-outline" label={t('searchAlertOpen')}
                  onPress={() => router.push({ pathname: '/search', params: { q: a.query } })} style={s.flex} />
                <Button kind="secondary" icon="trash-outline" label={t('searchAlertDelete')} onPress={() => remove(a)} style={s.flex} />
              </View>
            </View>
          ))}

          {list && list.length >= MAX_SEARCH_ALERTS ? <Txt v="muted">{t('searchAlertMax')}</Txt> : null}
          {list && list.length < MAX_SEARCH_ALERTS ? (
            <Button icon="search-outline" label={t('searchAlertNew')} onPress={() => router.push('/search')} />
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const useS = themed(C => StyleSheet.create({
  scroll: { paddingBottom: S.xxl },
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: S.lg, gap: S.md },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg, gap: S.md },
  row: { flexDirection: 'row', gap: S.md, alignItems: 'flex-start' },
  flex: { flex: 1 },
  bold: { fontWeight: '800' },
  text: { color: C.text },
  actions: { flexDirection: 'row', gap: S.sm }
}));
