import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { R, S, themed, useColors } from '@/theme';
import { Txt } from './ui';

/** «Θύμισέ μου» / "Remind me" on Home (owner 21/12/2026): one bar that opens the screen of the reminders. */
export function RemindBar() {
  const { t } = useI18n();
  const s = useS();
  const C = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t('remindTitle')}. ${t('remindBarText')}`}
      onPress={() => router.push('/remind')} style={({ pressed }) => [s.bar, pressed && s.pressed]}>
      <Ionicons name="notifications-outline" size={24} color={C.gold} accessible={false} />
      <View style={s.words}>
        <Txt style={s.title}>{t('remindTitle')}</Txt>
        <Txt v="small">{t('remindBarText')}</Txt>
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
