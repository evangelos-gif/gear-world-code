import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { CARD_TOPICS, withTopic, type PushTopic } from '@/lib/push-core';
import { pushCardWanted, turnPushOff, turnPushOn } from '@/lib/push';
import { whenScreenShown } from '@/lib/screen-shown';
import { useSettings } from '@/lib/settings-context';
import { MAX_WIDTH, R, S, themed, useColors } from '@/theme';
import { SwitchRow, TOPIC_TEXT } from './push-settings';
import { Button, Txt } from './ui';

/** How long Home shows on its own before the card slides up. */
const CARD_DELAY_MS = 1200;

/**
 * «Ειδοποιήσεις Gear World», the one-time card on Home (owner 23/12/2026: «προρυθμισμένο», and the customer turns it
 * off if they want). It shows on the first opening of 1.0.9 (after installing or updating), once per install, only
 * while it was never answered and the switch is off. The consent words come first, then the four topics, already on;
 * nothing is switched on and the phone asks nothing until «Ναι, θέλω ειδοποιήσεις» (Apple 4.5.4: the yes is the
 * consent). «Όχι τώρα», the back button or a tap outside keep the switch off, and the card never comes back by itself;
 * Settings keeps the switch. A no to the phone's own question after the yes: the card says notifications are off on
 * this phone, with the button to its settings.
 */
export function PushCard() {
  const { t, locale } = useI18n();
  const { country } = useSettings();
  const s = useS();
  const C = useColors();
  const bottom = useSafeAreaInsets().bottom;
  const [open, setOpen] = useState(false);
  const [topics, setTopics] = useState<PushTopic[]>([...CARD_TOPICS]);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  // Only once Home is really on show (never over the splash screen), and a moment later, so Home is seen first.
  useEffect(() => {
    let live = true;
    whenScreenShown()
      .then(() => new Promise(resolve => setTimeout(resolve, CARD_DELAY_MS)))
      .then(() => pushCardWanted())
      .then(w => { if (live && w) setOpen(true); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  if (!open) return null;
  const hint = { locale, country };

  const yes = async () => {
    setBusy(true);
    try {
      const r = await turnPushOn(hint, topics);
      if (r.permission.granted) setOpen(false); else setBlocked(true);
    } finally {
      setBusy(false);
    }
  };
  const notNow = () => {
    setOpen(false);
    void turnPushOff(hint);
  };
  // After the yes, closing only closes; before it, closing is «Όχι τώρα».
  const close = blocked ? () => setOpen(false) : notNow;

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={s.backdrop}>
        {/* The screen behind is dimmed with the theme's deepest colour; a tap there closes the card. */}
        <View style={s.dim} pointerEvents="none" />
        <Pressable style={s.flex} onPress={busy ? undefined : close} accessibilityRole="button"
          accessibilityLabel={blocked ? t('pushCardClose') : t('pushCardNotNow')} />
        <View style={[s.sheet, { paddingBottom: S.lg + bottom }]} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={s.inner} bounces={false}>
            <View style={s.head}>
              <Ionicons name="notifications-outline" size={26} color={C.gold} accessible={false} />
              <Txt v="h2" style={s.flex} accessibilityRole="header">{t('pushTitle')}</Txt>
            </View>
            {blocked ? (
              <>
                <Txt>{t('alertsOff')}</Txt>
                <Button kind="secondary" icon="settings-outline" label={t('openSettings')} onPress={() => { Linking.openSettings().catch(() => undefined); }} />
                <Button label={t('pushCardClose')} onPress={() => setOpen(false)} />
              </>
            ) : (
              <>
                <Txt v="muted">{t('pushCardText')}</Txt>
                <View style={s.card}>
                  {CARD_TOPICS.map(name => (
                    <SwitchRow key={name} label={t(TOPIC_TEXT[name].label)} hint={t(TOPIC_TEXT[name].hint)} value={topics.includes(name)}
                      disabled={busy} onChange={v => setTopics(withTopic(topics, name, v))} />
                  ))}
                </View>
                {topics.length === 0 ? <Txt v="small" accessibilityLiveRegion="polite">{t('pushCardPickOne')}</Txt> : null}
                <Button icon="notifications-outline" label={t('pushCardYes')} busy={busy} disabled={topics.length === 0}
                  onPress={() => { void yes(); }} />
                <Pressable accessibilityRole="button" onPress={notNow} disabled={busy} hitSlop={8} style={({ pressed }) => [s.notNow, pressed && s.pressed]}>
                  <Txt style={s.notNowText}>{t('pushCardNotNow')}</Txt>
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useS = themed(C => StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: C.bgDeep, opacity: 0.72 },
  sheet: {
    width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', maxHeight: '88%', backgroundColor: C.bg,
    borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, borderWidth: 1, borderColor: C.border
  },
  inner: { padding: S.lg, gap: S.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  notNow: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  notNowText: { color: C.muted, fontWeight: '700', textDecorationLine: 'underline' }
}));
