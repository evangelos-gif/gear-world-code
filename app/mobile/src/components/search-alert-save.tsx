import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useI18n } from '@/i18n';
import type { SearchResult } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { allowNotifications, canNotify } from '@/lib/notify';
import { localDay, syncBackgroundFromStore } from '@/lib/price-task';
import { readSearchAlerts, writeSearchAlerts } from '@/lib/search-alert-notify';
import {
  alertCurrency, cleanQuery, MAX_SEARCH_ALERTS, newAlertId, parseLimit, putAlert, sameQuery, seedAlert, type SearchAlert
} from '@/lib/search-alerts';
import { phoneRegion, useSettings } from '@/lib/settings-context';
import { R, S, themed, useColors } from '@/theme';
import { Button, Txt } from './ui';

const SYMBOL: Record<string, string> = { GBP: '£', EUR: '€', USD: '$', PLN: 'zł' };

/**
 * «Ψάξε για μένα» / "Search for me" on the search results (owner 23/12/2026): saves this search, with a price limit if
 * the person wants one, in their delivery currency. Every product shown now counts as seen, so the first notification is
 * only about new ones. The notification permission is asked only when the first search is saved; when it is refused the
 * search stays saved and the card says that notifications are off.
 */
export function SearchAlertSave({ query, result }: { query: string; result: SearchResult }) {
  const { t, locale } = useI18n();
  const { country } = useSettings();
  const s = useS();
  const C = useColors();
  const words = cleanQuery(query);
  const [list, setList] = useState<SearchAlert[] | null>(null);
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState('');
  const [message, setMessage] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOpen(false);
    setLimit('');
    setMessage('');
    setJustSaved(false);
  }, [words]);
  // Read again each time the screen shows: a search may have been deleted on «Οι αναζητήσεις μου» meanwhile.
  useFocusEffect(useCallback(() => {
    let live = true;
    readSearchAlerts().then(l => { if (live) setList(l); });
    canNotify().then(ok => { if (live) setAllowed(ok); });
    return () => { live = false; };
  }, [words]));

  const currency = useMemo(
    () => alertCurrency([country, result.country ?? '', phoneRegion()], result.products),
    [country, result]
  );

  if (!list) return null;
  const saved = list.find(a => sameQuery(a.query, words));
  const manage = <Button kind="secondary" icon="list-outline" label={t('searchAlertManage')} onPress={() => router.push('/search-alerts')} />;
  const off = !allowed ? (
    <View style={s.off}>
      <Txt v="small" style={s.flex}>{t('alertsOff')}</Txt>
      <Button kind="secondary" icon="settings-outline" label={t('openSettings')} onPress={() => { void Linking.openSettings(); }} />
    </View>
  ) : null;

  if (saved) {
    return (
      <View style={s.card} accessibilityLiveRegion="polite">
        <View style={s.row}>
          <Ionicons name="checkmark-circle-outline" size={24} color={C.gold} accessible={false} />
          <View style={s.flex}>
            <Txt style={s.title}>{t('searchAlertTitle')}</Txt>
            <Txt v="small" style={s.text}>{justSaved ? t('searchAlertSaved') : t('searchAlertAlready')}</Txt>
            <Txt v="small">{saved.max !== null ? t('searchAlertUpTo', { price: formatPrice(saved.max, saved.currency, locale) }) : t('searchAlertNoLimit')}</Txt>
          </View>
        </View>
        {off}
        {manage}
      </View>
    );
  }

  if (list.length >= MAX_SEARCH_ALERTS) {
    return (
      <View style={s.card}>
        <Txt v="small" style={s.text}>{t('searchAlertMax')}</Txt>
        {manage}
      </View>
    );
  }

  if (!open) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('searchAlertTitle')}. ${t('searchAlertOffer', { query: words })}`}
        accessibilityState={{ expanded: false }} onPress={() => setOpen(true)} style={({ pressed }) => [s.bar, pressed && s.pressed]}>
        <Ionicons name="notifications-outline" size={24} color={C.gold} accessible={false} />
        <View style={s.flex}>
          <Txt style={s.title}>{t('searchAlertTitle')}</Txt>
          <Txt v="small">{t('searchAlertOffer', { query: words })}</Txt>
        </View>
        <Ionicons name="chevron-down" size={20} color={C.muted} accessible={false} />
      </Pressable>
    );
  }

  const save = async () => {
    const lim = parseLimit(limit);
    if (!lim.ok) { setMessage(t('searchAlertLimitBad')); return; }
    setBusy(true);
    setMessage('');
    try {
      const now = await readSearchAlerts();
      if (now.length >= MAX_SEARCH_ALERTS && !now.some(a => sameQuery(a.query, words))) { setList(now); return; }
      // The question to allow notifications comes here, with the first saved search, never at start.
      const ok = now.length === 0 ? await allowNotifications(locale) : await canNotify();
      const alert = seedAlert({
        id: newAlertId(), query: words, max: lim.value, currency, where: country, answer: result, today: localDay()
      });
      const next = putAlert(now, alert);
      await writeSearchAlerts(next);
      // The one background task stays on while a price alert or a saved search exists.
      await syncBackgroundFromStore();
      setAllowed(ok);
      setJustSaved(true);
      setList(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.card}>
      <View style={s.row}>
        <Ionicons name="notifications-outline" size={24} color={C.gold} accessible={false} />
        <View style={s.flex}>
          <Txt style={s.title}>{t('searchAlertTitle')}</Txt>
          <Txt v="small" style={s.text}>{t('searchAlertOffer', { query: words })}</Txt>
        </View>
      </View>
      <Txt v="label">{t('searchAlertLimit', { currency: SYMBOL[currency] ?? currency })}</Txt>
      <TextInput value={limit} onChangeText={v => { setLimit(v); setMessage(''); }} placeholder={t('searchAlertLimitPlaceholder')}
        placeholderTextColor={C.faint} keyboardAppearance={C.mode} keyboardType="decimal-pad" maxLength={10}
        accessibilityLabel={t('searchAlertLimit', { currency })} style={s.input} />
      {message ? <Txt style={s.message} accessibilityLiveRegion="polite">{message}</Txt> : null}
      <Button icon="notifications-outline" label={t('searchAlertSave')} busy={busy} onPress={() => { void save(); }} />
      <Button kind="secondary" label={t('searchAlertCancel')} onPress={() => { setOpen(false); setMessage(''); }} />
    </View>
  );
}

const useS = themed(C => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 56,
    backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, paddingHorizontal: S.lg, paddingVertical: S.md
  },
  pressed: { backgroundColor: C.cardHigh },
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg, gap: S.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
  flex: { flex: 1, gap: 2 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '800' },
  text: { color: C.text },
  off: { gap: S.sm },
  input: { minHeight: 50, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, color: C.text, fontSize: 16, paddingHorizontal: S.md },
  message: { color: C.blue, fontWeight: '700' }
}));
