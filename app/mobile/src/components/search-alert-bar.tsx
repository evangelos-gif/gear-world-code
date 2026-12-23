import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { R, S, themed, useColors } from '@/theme';
import { Txt } from './ui';

/** «Ψάξε για μένα» / "Search for me" on Home (owner 23/12/2026), next to «Θύμισέ μου»: opens the saved searches. */
export function SearchAlertBar() {
  const { t } = useI18n();
  const s = useS();
  const C = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t('searchAlertTitle')}. ${t('searchAlertBarText')}`}
      onPress={() => router.push('/search-alerts')} style={({ pressed }) => [s.bar, pressed && s.pressed]}>
      <Ionicons name="search-outline" size={24} color={C.gold} accessible={false} />
      <View style={s.words}>
        <Txt style={s.title}>{t('searchAlertTitle')}</Txt>
        <Txt v="small">{t('searchAlertBarText')}</Txt>
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.muted} accessible={false} />
    </Pressable>
  );
}

const useS = themed(C => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 56,
    backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, paddingHorizontal: S.lg, paddingVertical: S.md
  },
  pressed: { backgroundColor: C.cardHigh },
  words: { flex: 1, gap: 2 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '800' }
}));
