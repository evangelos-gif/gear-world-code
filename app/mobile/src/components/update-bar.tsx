import Ionicons from '@expo/vector-icons/Ionicons';
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState, Platform, Pressable, StyleSheet } from 'react-native';

import { useI18n } from '@/i18n';
import { fetchQuietly, shouldCheckOnResume, updateBarWanted } from '@/lib/update-ready';
import { R, S, themed, useColors } from '@/theme';
import { Txt } from './ui';

/**
 * «Νέα έκδοση έτοιμη · Πατήστε για άνοιγμα» (owner 23/12/2026), at the top of Home on Android only: shown as soon as an
 * update we sent has downloaded in the background; one tap restarts the app on the new code. Coming back to the app
 * after 30 minutes or more asks once more for a newer update, quietly. Never on the iPhone (no updates there, Apple 5.6).
 */
export function UpdateBar() {
  const { t } = useI18n();
  const s = useS();
  const C = useColors();
  const { isUpdatePending } = Updates.useUpdates();
  const lastCheck = useRef(Date.now());
  const android = Platform.OS === 'android' && !__DEV__ && Updates.isEnabled;
  useEffect(() => {
    if (!android) return;
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active' || !shouldCheckOnResume(lastCheck.current, Date.now())) return;
      lastCheck.current = Date.now();
      void fetchQuietly(Updates);
    });
    return () => sub.remove();
  }, [android]);
  if (!updateBarWanted({ os: Platform.OS, dev: __DEV__, isEnabled: Updates.isEnabled, isUpdatePending })) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t('updateReady')}. ${t('updateTap')}`}
      onPress={() => { Updates.reloadAsync().catch(() => undefined); }} style={({ pressed }) => [s.bar, pressed && s.pressed]}>
      <Ionicons name="sparkles-outline" size={20} color={C.onGold} accessible={false} />
      <Txt style={s.text}>{t('updateReady')} · {t('updateTap')}</Txt>
      <Ionicons name="refresh" size={20} color={C.onGold} accessible={false} />
    </Pressable>
  );
}

const useS = themed(C => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 48, marginHorizontal: S.lg, marginTop: S.sm,
    backgroundColor: C.goldFill, borderRadius: R.lg, paddingHorizontal: S.lg, paddingVertical: S.sm
  },
  pressed: { opacity: 0.85 },
  text: { flex: 1, color: C.onGold, fontSize: 15, lineHeight: 20, fontWeight: '800' }
}));
