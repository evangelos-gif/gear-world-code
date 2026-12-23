import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, Switch, View } from 'react-native';

import { useI18n, type TextKey } from '@/i18n';
import { PUSH_TOPICS, type PushState, type PushTopic } from '@/lib/push-core';
import {
  pushAvailable, pushPermission, readPush, setPushTopic, turnPushOff, turnPushOn, type PushChange, type PushPermission
} from '@/lib/push';
import { useSettings } from '@/lib/settings-context';
import { R, S, themed, useColors } from '@/theme';
import { Button, Txt } from './ui';

export const TOPIC_TEXT: Record<PushTopic, { label: TextKey; hint: TextKey }> = {
  articles: { label: 'pushTopicArticles', hint: 'pushTopicArticlesHint' },
  gifts: { label: 'pushTopicGifts', hint: 'pushTopicGiftsHint' },
  news: { label: 'pushTopicNews', hint: 'pushTopicNewsHint' },
  campaigns: { label: 'pushTopicCampaigns', hint: 'pushTopicCampaignsHint' }
};

/** A switch in the theme's colours: on is gold and to the right, off is grey and to the left; the place says it too. */
export function SwitchRow({ label, hint, value, disabled, onChange, icon }: {
  label: string; hint?: string; value: boolean; disabled?: boolean; onChange: (v: boolean) => void;
  icon?: 'notifications-outline' | 'notifications-off-outline';
}) {
  const s = useS();
  const C = useColors();
  return (
    <View style={s.row}>
      {icon ? <Ionicons name={icon} size={22} color={value ? C.gold : C.muted} accessible={false} /> : null}
      <View style={s.flex}>
        <Txt style={value ? s.bold : null}>{label}</Txt>
        {hint ? <Txt v="small">{hint}</Txt> : null}
      </View>
      <Switch value={value} disabled={disabled} onValueChange={onChange} accessibilityLabel={hint ? `${label}. ${hint}` : label}
        trackColor={{ false: C.faint, true: C.goldFill }} thumbColor={C.card} ios_backgroundColor={C.faint} />
    </View>
  );
}

/**
 * «Ειδοποιήσεις Gear World» in Settings (owner 23/12/2026, version 1.0.9). The consent words show first, before the
 * switch and so before the phone's question (Apple 4.5.4). The switch is off until the person turns it on; then the
 * four topics are on, and each can be turned off. Without the phone's permission: «notifications are off on this
 * phone» with the button to its settings. A phone that could not get a token (no internet, or no Google Play
 * services) gets a short note; the app tries again at the next start, quietly.
 */
export function PushSettings() {
  const { t, locale } = useI18n();
  const { country } = useSettings();
  const s = useS();
  const [state, setState] = useState<PushState | null>(null);
  const [permission, setPermission] = useState<PushPermission>({ granted: true, canAskAgain: true });
  const [busy, setBusy] = useState(false);
  // Only the newest change shows what the Hub was told, so a slower older answer never flips a switch back.
  const latest = useRef(0);

  const refresh = useCallback(() => {
    readPush().then(setState).catch(() => undefined);
    pushPermission().then(setPermission).catch(() => undefined);
  }, []);
  // Read again each time Settings shows, and when the person comes back from the phone's settings.
  useFocusEffect(refresh);
  useEffect(() => {
    const sub = AppState.addEventListener('change', now => { if (now === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  if (!pushAvailable() || !state) return null;
  const hint = { locale, country };

  const show = (r: PushChange) => {
    const mine = ++latest.current;
    setState(r.state);
    r.synced.then(v => { if (mine === latest.current) setState(v); }).catch(() => undefined);
  };

  const master = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        // The question comes here only, after the words above, and once: the switch, then the phone's question.
        const r = await turnPushOn(hint);
        setPermission(r.permission);
        show(r);
      } else {
        show(await turnPushOff(hint));
      }
    } finally {
      setBusy(false);
    }
  };

  const topic = async (name: PushTopic, on: boolean) => {
    show(await setPushTopic(name, on, hint));
  };

  const blocked = state.on && !permission.granted;
  return (
    <>
      <Txt v="h2">{t('pushTitle')}</Txt>
      <View style={s.card}>
        <View style={s.pad}>
          <Txt v="small">{t('pushConsent')}</Txt>
        </View>
        <SwitchRow label={t('pushMaster')} value={state.on} disabled={busy} onChange={v => { void master(v); }}
          icon={state.on ? 'notifications-outline' : 'notifications-off-outline'} />
        {state.on ? PUSH_TOPICS.map(name => (
          <SwitchRow key={name} label={t(TOPIC_TEXT[name].label)} hint={t(TOPIC_TEXT[name].hint)} value={state.topics.includes(name)}
            disabled={busy} onChange={v => { void topic(name, v); }} />
        )) : null}
        {blocked ? (
          <View style={s.pad}>
            <Txt v="small">{t('alertsOff')}</Txt>
            <Button kind="secondary" icon="settings-outline" label={t('openSettings')} onPress={() => { Linking.openSettings().catch(() => undefined); }} />
          </View>
        ) : null}
        {state.on && !blocked && state.noToken ? (
          <View style={s.pad} accessibilityLiveRegion="polite">
            <Txt v="small">{t('pushNoToken')}</Txt>
            {Platform.OS === 'android' ? <Txt v="small">{t('pushNoPlay')}</Txt> : null}
          </View>
        ) : null}
        <View style={s.pad}>
          <Txt v="small">{t('pushPrivacy')}</Txt>
        </View>
      </View>
    </>
  );
}

const useS = themed(C => StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  pad: { padding: S.lg, gap: S.sm, borderBottomWidth: 1, borderBottomColor: C.border },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.sm, borderBottomWidth: 1, borderBottomColor: C.border },
  flex: { flex: 1 },
  bold: { fontWeight: '800' }
}));
