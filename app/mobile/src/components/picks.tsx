import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import type { Picks as PicksData } from '@/lib/api';
import { picksPage } from '@/lib/picks-pages';
import { worldTitle } from '@/lib/worlds-meta';
import { useWorlds } from '@/lib/worlds-context';
import { R, S, themed, useColors } from '@/theme';
import { ProductCard } from './product-card';
import { Chip, Txt } from './ui';

/**
 * «Picked from N Gear Worlds» right under the search on Home, as on the Hub's home page from Mon 7/12/2026 (owner
 * 6/12/2026: «ΕΠΙΛΟΓΕΣ ΟΠΩΣ ΣΤΟ HUB», idea A, lessons L282): the Hub's picks for the delivery country, a tab per Gear
 * World ("All" first), 4 product cards at a time (two by two) and the arrows with «1 / 4» for the next 4. Nothing moves
 * by itself and nothing changes on a timer (L35). Shown only when at least 2 Gear Worlds answered with pictures.
 */
export function Picks({ picks }: { picks: PicksData }) {
  const { t, list } = useI18n();
  const { find } = useWorlds();
  const C = useColors();
  const s = useS();
  const [tab, setTab] = useState<string>('all');
  const [page, setPage] = useState(0);
  // A picture the retailer does not let the app show: that product makes room for the next one (as the Hub).
  const [bad, setBad] = useState<ReadonlySet<string>>(() => new Set());
  const products = picks.products.filter(p => !bad.has(p.key));
  const worlds = picks.worlds.filter(w => products.some(p => p.worldKey === w));
  if (worlds.length < 2) return null;
  const current = tab === 'all' || worlds.includes(tab) ? tab : 'all';
  const shown = picksPage(products, worlds, current, page);
  const dropImage = (key: string) => setBad(old => (old.has(key) ? old : new Set([...old, key])));
  const choose = (w: string) => { setTab(w); setPage(0); };
  const step = (by: number) => setPage(shown.page + by);
  const name = (key: string) => {
    const p = picks.products.find(x => x.worldKey === key);
    return worldTitle({ key, name: find(key)?.name || p?.worldName || key }, list('worldTitles'));
  };
  const rows: (typeof shown.products)[] = [];
  for (let i = 0; i < shown.products.length; i += 2) rows.push(shown.products.slice(i, i + 2));
  return (
    <View style={s.wrap}>
      <View>
        <Txt v="h2">{t('picksTitle', { count: worlds.length })}</Txt>
        <Txt v="muted">{t('picksSub')}</Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
        <Chip label={t('picksAll')} selected={current === 'all'} onPress={() => choose('all')} />
        {worlds.map(w => <Chip key={w} label={name(w)} selected={current === w} onPress={() => choose(w)} />)}
      </ScrollView>
      <View style={s.grid}>
        {rows.map(row => (
          <View key={row.map(p => p.key).join('|')} style={s.row}>
            {row.map(p => <View key={p.key} style={s.cell}><ProductCard product={p} showWorld nameLines={2} onImageError={() => dropImage(p.key)} /></View>)}
            {row.length === 1 ? <View style={s.cell} /> : null}
          </View>
        ))}
      </View>
      {shown.pages > 1 ? (
        <View style={s.pager}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('picksPrev')} onPress={() => step(-1)} hitSlop={4}
            style={({ pressed }) => [s.round, pressed && s.pressed]}>
            <Ionicons name="chevron-back" size={22} color={C.text} />
          </Pressable>
          <Txt style={s.count} accessibilityLiveRegion="polite">{`${shown.page + 1} / ${shown.pages}`}</Txt>
          <Pressable accessibilityRole="button" accessibilityLabel={t('picksNext')} onPress={() => step(1)} hitSlop={4}
            style={({ pressed }) => [s.round, pressed && s.pressed]}>
            <Ionicons name="chevron-forward" size={22} color={C.text} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const useS = themed(C => StyleSheet.create({
  wrap: { gap: S.md },
  tabs: { gap: S.sm, paddingVertical: 2 },
  grid: { gap: S.md },
  row: { flexDirection: 'row', gap: S.md },
  cell: { flex: 1 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: S.sm },
  round: {
    width: 44, height: 44, borderRadius: R.pill, borderWidth: 1, borderColor: C.text, alignItems: 'center',
    justifyContent: 'center', backgroundColor: 'transparent'
  },
  pressed: { opacity: 0.6 },
  count: { minWidth: 48, textAlign: 'center', fontWeight: '700', color: C.text }
}));
