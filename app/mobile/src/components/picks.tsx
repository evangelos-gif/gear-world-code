import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import type { Picks as PicksData } from '@/lib/api';
import { worldTitle } from '@/lib/worlds-meta';
import { useWorlds } from '@/lib/worlds-context';
import { S } from '@/theme';
import { ProductCard } from './product-card';
import { Chip, Txt } from './ui';

/**
 * «Picked from N Gear Worlds» on Home, as on the Hub's new home page (7/12/2026, lessons L282): the Hub's picks for the
 * country, a tab per Gear World ("All" first) and the product cards two by two. Nothing moves by itself and nothing
 * changes on a timer (L35). Shown only when at least 2 Gear Worlds answered.
 */
export function Picks({ picks }: { picks: PicksData }) {
  const { t, list } = useI18n();
  const { find } = useWorlds();
  const [tab, setTab] = useState<string>('all');
  if (picks.worlds.length < 2) return null;
  const current = tab === 'all' || picks.worlds.includes(tab) ? tab : 'all';
  const shown = current === 'all' ? picks.products : picks.products.filter(p => p.worldKey === current);
  const name = (key: string) => {
    const p = picks.products.find(x => x.worldKey === key);
    return worldTitle({ key, name: find(key)?.name || p?.worldName || key }, list('worldTitles'));
  };
  const rows: (typeof shown)[] = [];
  for (let i = 0; i < shown.length; i += 2) rows.push(shown.slice(i, i + 2));
  return (
    <View style={s.wrap}>
      <Txt v="h2">{t('picksTitle', { count: picks.worlds.length })}</Txt>
      <Txt v="muted">{t('picksSub')}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
        <Chip label={t('picksAll')} selected={current === 'all'} onPress={() => setTab('all')} />
        {picks.worlds.map(w => <Chip key={w} label={name(w)} selected={current === w} onPress={() => setTab(w)} />)}
      </ScrollView>
      <View style={s.grid}>
        {rows.map(row => (
          <View key={row.map(p => p.key).join('|')} style={s.row}>
            {row.map(p => <View key={p.key} style={s.cell}><ProductCard product={p} showWorld /></View>)}
            {row.length === 1 ? <View style={s.cell} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: S.md },
  tabs: { gap: S.sm, paddingVertical: 2 },
  grid: { gap: S.md },
  row: { flexDirection: 'row', gap: S.md },
  cell: { flex: 1 }
});
