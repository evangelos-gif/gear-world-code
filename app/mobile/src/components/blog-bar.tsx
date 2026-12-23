import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { blogUrl } from '@/lib/client';
import { openInBrowser } from '@/lib/open';
import { phoneRegion, useSettings } from '@/lib/settings-context';
import { R, S, themed, useColors } from '@/theme';
import { Txt } from './ui';

/**
 * «Άρθρα & οδηγοί» / "Articles & guides" on Home (owner 23/12/2026, «Α τώρα, Γ στην 1.0.9»): one bar that opens our
 * blog in the phone's browser, gearworld.gr/blog/ for Greece and Cyprus and gearworldhub.com/blog/ elsewhere. Reading
 * inside the app comes with 1.0.9 (option Γ).
 */
export function BlogBar() {
  const { t } = useI18n();
  const { country } = useSettings();
  const s = useS();
  const C = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${t('blogTitle')}. ${t('blogBarText')}`} accessibilityHint={t('opensBrowser')}
      onPress={() => openInBrowser(blogUrl(country, phoneRegion()))} style={({ pressed }) => [s.bar, pressed && s.pressed]}>
      <Ionicons name="newspaper-outline" size={24} color={C.gold} accessible={false} />
      <View style={s.words}>
        <Txt style={s.title}>{t('blogTitle')}</Txt>
        <Txt v="small">{t('blogBarText')}</Txt>
      </View>
      <Ionicons name="open-outline" size={20} color={C.muted} accessible={false} />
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
