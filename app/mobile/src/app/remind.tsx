import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';

import { Button, Chip, Dropdown, Screen, TopBar, Txt } from '@/components/ui';
import { useI18n, type TextKey } from '@/i18n';
import { formatDay } from '@/lib/format';
import { findNames, isoDay, movesWithEaster, nameDay, type NameDay } from '@/lib/namedays';
import { allowNotifications, canNotify } from '@/lib/notify';
import { readReminders, scheduleReminders, writeReminders } from '@/lib/remind-notify';
import {
  daysInMonth, LABEL_MAX, MAX_REMINDERS, newReminderId, nextEvent, REMINDER_KINDS, today, validReminder, WHO_MAX,
  type Reminder, type ReminderKind
} from '@/lib/reminders';
import { phoneRegion, useSettings } from '@/lib/settings-context';
import { MAX_WIDTH, R, S, themed, useColors } from '@/theme';

// «Θύμισέ μου» / "Remind me" (owner 21/12/2026, chat 1 block ~15:20): up to 5 name days, birthdays, anniversaries or
// other days, kept on the phone only. The notification permission is asked only when «Θύμισέ μου» is tapped.
const KIND_LABEL: Record<ReminderKind, TextKey> = {
  nameday: 'remindKindNameday', birthday: 'remindKindBirthday', anniversary: 'remindKindAnniversary', other: 'remindKindOther'
};
const KIND_ICON: Record<ReminderKind, 'flower-outline' | 'gift-outline' | 'heart-outline' | 'calendar-outline'> = {
  nameday: 'flower-outline', birthday: 'gift-outline', anniversary: 'heart-outline', other: 'calendar-outline'
};

type Draft = { id: string; kind: ReminderKind; who: string; name: string; typed: string; label: string; m: string; d: string };
const emptyDraft = (): Draft => ({ id: newReminderId(), kind: 'nameday', who: '', name: '', typed: '', label: '', m: '', d: '' });
const toDraft = (r: Reminder): Draft => ({
  id: r.id, kind: r.kind, who: r.who, name: r.name ?? '', typed: '', label: r.label ?? '', m: r.m ? String(r.m) : '', d: r.d ? String(r.d) : ''
});

export default function RemindScreen() {
  const { t, locale } = useI18n();
  const { country } = useSettings();
  const s = useS();
  const C = useColors();
  const [list, setList] = useState<Reminder[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState('');
  const [allowed, setAllowed] = useState(true);
  const scroll = useRef<ScrollViewInstance>(null);
  const where = country || phoneRegion();

  useEffect(() => {
    let live = true;
    readReminders().then(l => { if (live) setList(l); });
    canNotify().then(ok => { if (live) setAllowed(ok); });
    return () => { live = false; };
  }, []);

  const store = useCallback(async (next: Reminder[]) => {
    setList(next);
    await writeReminders(next);
    await scheduleReminders(next, locale, where);
  }, [locale, where]);

  const nameLabel = useCallback((n: NameDay) => (locale === 'el-GR' ? n.el : `${n.el} (${n.lat})`), [locale]);
  const dateOf = useCallback((r: Reminder) => {
    const next = nextEvent(r, today());
    return next ? formatDay(isoDay(next), locale) : '';
  }, [locale]);
  const nextText = (r: Reminder) => t('remindNext', { date: dateOf(r) });
  // The form is under the list: it is scrolled into sight when it opens.
  const showForm = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 150);

  const save = async () => {
    if (!draft) return;
    const r = validReminder({
      id: draft.id, kind: draft.kind, who: draft.who, name: draft.name, label: draft.label, m: Number(draft.m), d: Number(draft.d)
    });
    if (!r) { setMessage(t('remindMissing')); return; }
    const next = list.some(x => x.id === r.id) ? list.map(x => (x.id === r.id ? r : x)) : [...list, r].slice(0, MAX_REMINDERS);
    // The question to allow notifications comes here, never at start.
    const ok = await allowNotifications(locale);
    setAllowed(ok);
    await store(next);
    setDraft(null);
    setMessage(ok ? t('remindSaved', { date: dateOf(r) }) : '');
  };

  const remove = (r: Reminder) => {
    Alert.alert(t('remindDeleteAsk'), r.who, [
      { text: t('remindCancel'), style: 'cancel' },
      { text: t('remindDelete'), style: 'destructive', onPress: () => { setMessage(''); void store(list.filter(x => x.id !== r.id)); } }
    ]);
  };

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: (() => { try { return new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 15))); } catch { return String(i + 1); } })()
  })), [locale]);
  const days = useMemo(() => {
    const max = draft?.m ? daysInMonth(Number(draft.m)) : 31;
    return Array.from({ length: max }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
  }, [draft?.m]);

  const chosen = draft?.kind === 'nameday' ? nameDay(draft.name) : null;
  const matches = draft?.kind === 'nameday' && !chosen ? findNames(draft.typed) : [];

  return (
    <Screen bottom>
      <TopBar title={t('remindTitle')} />
      <ScrollView ref={scroll} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.inner}>
          <Txt>{t('remindIntro')}</Txt>
          <View style={s.privacy}>
            <Ionicons name="phone-portrait-outline" size={18} color={C.muted} />
            <Txt v="small" style={s.flex}>{t('remindPrivacy')}</Txt>
          </View>

          {!allowed && list.length ? (
            <View style={s.card}>
              <Txt>{t('alertsOff')}</Txt>
              <Button kind="secondary" icon="settings-outline" label={t('openSettings')} onPress={() => { void Linking.openSettings(); }} />
            </View>
          ) : null}

          {list.length === 0 && !draft ? <Txt v="muted">{t('remindNoneYet')}</Txt> : null}
          {list.map(r => {
            const n = r.kind === 'nameday' ? nameDay(r.name) : null;
            return (
              <View key={r.id} style={s.card}>
                <View style={s.row}>
                  <Ionicons name={KIND_ICON[r.kind]} size={22} color={C.gold} />
                  <View style={s.flex}>
                    <Txt style={s.bold}>{r.who}</Txt>
                    <Txt v="small">{r.kind === 'other' ? r.label : n ? `${t(KIND_LABEL[r.kind])} · ${nameLabel(n)}` : t(KIND_LABEL[r.kind])}</Txt>
                    <Txt v="small" style={s.next}>{nextText(r)}{n && movesWithEaster(n) ? ` · ${t('remindMovable')}` : ''}</Txt>
                  </View>
                </View>
                <View style={s.actions}>
                  <Button kind="secondary" icon="create-outline" label={t('remindEdit')} onPress={() => { setMessage(''); setDraft(toDraft(r)); showForm(); }} style={s.flex} />
                  <Button kind="secondary" icon="trash-outline" label={t('remindDelete')} onPress={() => remove(r)} style={s.flex} />
                </View>
              </View>
            );
          })}

          {message ? <Txt style={s.message} accessibilityLiveRegion="polite">{message}</Txt> : null}

          {!draft && list.length < MAX_REMINDERS ? (
            <Button icon="add" label={t('remindAdd')} onPress={() => { setMessage(''); setDraft(emptyDraft()); showForm(); }} />
          ) : null}
          {!draft && list.length >= MAX_REMINDERS ? <Txt v="muted">{t('remindMax')}</Txt> : null}

          {draft ? (
            <View style={s.card}>
              <Txt v="label">{t('remindWhat')}</Txt>
              <View style={s.chips}>
                {REMINDER_KINDS.map(k => (
                  <Chip key={k} label={t(KIND_LABEL[k])} selected={draft.kind === k} onPress={() => setDraft({ ...draft, kind: k })} />
                ))}
              </View>

              {draft.kind === 'nameday' ? (
                <>
                  <Txt v="label">{t('remindName')}</Txt>
                  {chosen ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${nameLabel(chosen)}. ${t('remindEdit')}`}
                      onPress={() => setDraft({ ...draft, name: '', typed: '' })} style={s.chosen}>
                      <Txt style={[s.flex, s.bold]}>{nameLabel(chosen)} · {dateOf({ id: 'x0000', kind: 'nameday', who: '-', name: chosen.id })}</Txt>
                      <Ionicons name="close-circle-outline" size={22} color={C.muted} />
                    </Pressable>
                  ) : (
                    <>
                      <TextInput value={draft.typed} onChangeText={v => setDraft({ ...draft, typed: v })} placeholder={t('remindNamePlaceholder')}
                        placeholderTextColor={C.faint} keyboardAppearance={C.mode} autoCorrect={false} maxLength={30}
                        accessibilityLabel={t('remindName')} style={s.input} />
                      {matches.map(n => (
                        <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={nameLabel(n)}
                          onPress={() => setDraft({ ...draft, name: n.id, typed: '', who: draft.who || n.el })}
                          style={({ pressed }) => [s.match, pressed && s.pressed]}>
                          <Txt style={s.flex}>{nameLabel(n)}</Txt>
                          <Ionicons name="add-circle-outline" size={20} color={C.gold} />
                        </Pressable>
                      ))}
                      {draft.typed.trim().length >= 3 && matches.length === 0 ? <Txt v="small">{t('remindNameNone')}</Txt> : null}
                    </>
                  )}
                </>
              ) : null}

              <Txt v="label">{t('remindWho')}</Txt>
              <TextInput value={draft.who} onChangeText={v => setDraft({ ...draft, who: v })} placeholder={t('remindWhoPlaceholder')}
                placeholderTextColor={C.faint} keyboardAppearance={C.mode} maxLength={WHO_MAX} accessibilityLabel={t('remindWho')} style={s.input} />

              {draft.kind === 'other' ? (
                <>
                  <Txt v="label">{t('remindLabel')}</Txt>
                  <TextInput value={draft.label} onChangeText={v => setDraft({ ...draft, label: v })} placeholder={t('remindLabelPlaceholder')}
                    placeholderTextColor={C.faint} keyboardAppearance={C.mode} maxLength={LABEL_MAX} accessibilityLabel={t('remindLabel')} style={s.input} />
                </>
              ) : null}

              {draft.kind !== 'nameday' ? (
                <>
                  <Dropdown label={t('remindMonth')} value={draft.m} options={[{ value: '', label: '—' }, ...months]}
                    onChange={m => setDraft({ ...draft, m, d: draft.d && Number(draft.d) > daysInMonth(Number(m)) ? '' : draft.d })} />
                  <Dropdown label={t('remindDay')} value={draft.d} options={[{ value: '', label: '—' }, ...days]} onChange={d => setDraft({ ...draft, d })} />
                </>
              ) : null}

              <Button icon="notifications-outline" label={t('remindSave')} onPress={() => { void save(); }} />
              <Button kind="secondary" label={t('remindCancel')} onPress={() => { setDraft(null); setMessage(''); }} />
            </View>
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
  next: { color: C.muted },
  actions: { flexDirection: 'row', gap: S.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  input: { minHeight: 50, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, color: C.text, fontSize: 16, paddingHorizontal: S.md },
  match: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.md, borderRadius: R.md, borderWidth: 1, borderColor: C.border },
  chosen: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.md, borderRadius: R.md, borderWidth: 1, borderColor: C.gold },
  pressed: { backgroundColor: C.cardHigh },
  message: { color: C.blue, fontWeight: '700' }
}));
