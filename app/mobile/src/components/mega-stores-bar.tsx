import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { hasMegaStoresPage, megaStoresUrl } from '@/lib/client';
import { openInBrowser } from '@/lib/open';
import { phoneRegion, useSettings } from '@/lib/settings-context';
import { DarkScope } from '@/lib/theme-context';
import { DARK, R, S } from '@/theme';
import { Txt } from './ui';

// The same dark navy and gold as the Android card, in both themes.
const C = DARK;

/**
 * iPhone 1.0.6 (owner 18/12/2026, «ΕΓΚΡΙΝΩ ΜΠΑΡΑ MEGA STORES ΣΤΟ IPHONE»): one bar on Home, "Mega Stores · The big
 * retailers of your country in one place →". A tap opens megastoresgearworld.com in the phone's browser, at the page of
 * the delivery country (UK or Greece), never inside the app. Unlike the Android card it names no retailer and reads
 * nothing from our server: the words and the address are in the app (Apple's guideline 5.6 reviews, lessons L226).
 */
export function MegaStoresBar() {
  const { t } = useI18n();
  const { country } = useSettings();
  const region = phoneRegion();
  if (!hasMegaStoresPage(country, region)) return null;
  const open = () => openInBrowser(megaStoresUrl(country, region));
  return (
    <DarkScope>
      <Pressable accessibilityRole="link" accessibilityLabel={`Mega Stores. ${t('megaText')}`} accessibilityHint={t('opensBrowser')}
        onPress={open} style={({ pressed }) => [s.bar, pressed && s.pressed]}>
        <Ionicons name="storefront-outline" size={24} color={C.gold} accessible={false} />
        <View style={s.words}>
          <Txt style={s.title}>Mega Stores</Txt>
          <Txt style={s.text}>{t('megaText')}</Txt>
        </View>
        <Ionicons name="open-outline" size={20} color={C.gold} accessible={false} />
      </Pressable>
    </DarkScope>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 56,
    backgroundColor: C.bgDeep, borderRadius: R.lg, borderWidth: 1, borderColor: C.gold, paddingHorizontal: S.lg, paddingVertical: S.md
  },
  pressed: { opacity: 0.85 },
  words: { flex: 1, gap: 2 },
  title: { color: C.text, fontSize: 17, lineHeight: 22, fontWeight: '800' },
  text: { color: C.muted, fontSize: 14, lineHeight: 19 }
});
