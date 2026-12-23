import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProductCard } from '@/components/product-card';
import { SearchAlertSave } from '@/components/search-alert-save';
import { SearchBox } from '@/components/search-box';
import { Dropdown, ErrorBox, Loading, Screen, TopBar, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { errorKey, searchAll, type SearchResult } from '@/lib/api';
import { COUNTRY_NAMES } from '@/lib/client';
import { countByWorld, decodePhotoParam, encodePhotoParam, orderByBest, photoResults, photoWords } from '@/lib/photo';
import { rememberProducts } from '@/lib/product-cache';
import { useSettings } from '@/lib/settings-context';
import { worldTitle } from '@/lib/worlds-meta';
import { useWorlds } from '@/lib/worlds-context';
import { MAX_WIDTH, S, themed, useColors } from '@/theme';

export default function SearchScreen() {
  const s = useS();
  const C = useColors();
  const { t, list } = useI18n();
  const { find } = useWorlds();
  // A new delivery country (Settings, 1.0.2) searches again.
  const { country } = useSettings();
  // Android draws the app behind its own buttons at the bottom: the list ends above them (owner, 4/11/2026).
  const bottom = useSafeAreaInsets().bottom;
  const params = useLocalSearchParams<{ q?: string; photo?: string }>();
  const q = String(params.q ?? '').trim();
  // Set when the search came from a photo: then the words are searched like the Hub's camera button does.
  const photoParam = String(params.photo ?? '');
  const photo = useMemo(() => decodePhotoParam(photoParam), [photoParam]);
  const [used, setUsed] = useState(q);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<'' | 'busyError' | 'loadError'>('');
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>('');

  const run = useCallback(async () => {
    if (q.length < 2) return;
    setLoading(true);
    setError('');
    setFilter('');
    try {
      if (photo) {
        let partial = false;
        const found = await photoResults(photo, async words => {
          try {
            const r = await searchAll(words);
            if (r.partial) partial = true;
            return r.products;
          } catch {
            return null;
          }
        });
        if (!found) throw new Error('load');
        const products = orderByBest(found.products, photo.world?.key);
        rememberProducts(products);
        setUsed(found.query);
        setResult({ products, counts: countByWorld(products), partial });
      } else {
        const r = await searchAll(q);
        rememberProducts(r.products);
        setUsed(q);
        setResult(r);
      }
    } catch (e) {
      setResult(null);
      setError(errorKey(e));
    } finally {
      setLoading(false);
    }
  }, [q, photo, country]);

  useEffect(() => { run(); }, [run]);

  const titles = list('worldTitles');
  const shown = useMemo(() => (result ? result.products.filter(p => !filter || p.worldKey === filter) : []), [result, filter]);
  const worldLabel = (key: string) => {
    const w = find(key);
    return w ? worldTitle(w, titles) : key;
  };

  const best = photo?.world ? (find(photo.world.key) ? worldLabel(photo.world.key) : photo.world.name) : '';

  const header = (
    <View style={s.header}>
      <SearchBox key={`${q}|${photoParam}|${used}`} initial={photo && !loading ? used : q}
        onSearch={v => router.setParams({ q: v, photo: '' })}
        onPhoto={a => router.setParams({ q: a.query, photo: encodePhotoParam(a) })} />
      {loading ? <Loading label={t('searchingAll', { query: q })} /> : null}
      {error ? <ErrorBox message={t(error)} onRetry={run} /> : null}
      {photo && result && !loading ? (
        <View style={s.photo} accessibilityLiveRegion="polite">
          <Txt style={s.photoFound}>{t('photoFound', { words: photoWords(photo, used) })}</Txt>
          {photo.brand ? <Txt v="small" style={s.photoMeta}>{t('photoBrand', { brand: photo.brand })}</Txt> : null}
          {best ? <Txt v="small" style={s.photoMeta}>{t('photoBestMatch', { world: best })}</Txt> : null}
          <Txt v="small" style={s.photoHint}>{t('photoEditHint')}</Txt>
        </View>
      ) : null}
      {result && !loading ? (
        <View style={s.summary}>
          <Txt v="muted" accessibilityLiveRegion="polite">
            {result.products.length > 0
              ? t('productsFound', { count: result.products.length, worlds: Object.keys(result.counts).length })
              : t('noProductsFor', { query: photo ? used : q })}
          </Txt>
          {result.products.length === 0 ? (
            // Nothing found: a friendly next step instead of a dead end (Idea 17 Α, version 1.0.2).
            <View style={s.help}>
              <Ionicons name="bulb-outline" size={20} color={C.gold} accessible={false} />
              <View style={s.helpText}>
                <Txt v="small" style={s.helpLine}>{t('noResultsHelp')}</Txt>
                {country ? <Txt v="small" style={s.helpLine}>{t('noResultsCountry', { country: COUNTRY_NAMES[country] })}</Txt> : null}
              </View>
            </View>
          ) : null}
          {result.partial ? <Txt v="small" style={s.partial}>{t('partial')}</Txt> : null}
          {/* «Ψάξε για μένα» (owner 23/12/2026): a typed search can be saved; the phone runs it again in the background. A
              photo search is not offered: the background runs the same text search as this screen, one request. */}
          {!photo && used === q && q.length >= 2 ? <SearchAlertSave query={used} result={result} /> : null}
          {Object.keys(result.counts).length > 1 ? (
            <Dropdown label={t('worldLabel')} value={filter} onChange={setFilter}
              options={[{ value: '', label: `${t('allFilter')} (${result.products.length})` },
                ...Object.entries(result.counts).map(([k, n]) => ({ value: k, label: `${worldLabel(k)} (${n})` }))]} />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <TopBar title={t('searchButton')} />
      <FlatList
        data={loading || error ? [] : shown}
        keyExtractor={p => p.key}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={s.colWrap}
        contentContainerStyle={[s.list, { paddingBottom: S.xxl + bottom }]}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <View style={s.cell}><ProductCard product={item} showWorld /></View>}
      />
    </Screen>
  );
}

const useS = themed(C => StyleSheet.create({
  list: { paddingHorizontal: S.lg, paddingBottom: S.xxl, gap: S.md, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  header: { gap: S.md, paddingTop: S.lg, paddingBottom: S.sm },
  summary: { gap: S.sm },
  photo: { gap: S.xs, padding: S.md, borderRadius: 12, borderWidth: 1, borderColor: C.border, borderLeftWidth: 4, borderLeftColor: C.gold, backgroundColor: C.card },
  photoFound: { color: C.text, fontWeight: '800' },
  photoMeta: { color: C.text },
  photoHint: { color: C.faint },
  partial: { color: C.blue },
  help: { flexDirection: 'row', gap: S.sm, padding: S.md, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  helpText: { flex: 1, gap: S.xs },
  helpLine: { color: C.text },
  colWrap: { gap: S.md },
  cell: { flex: 1, maxWidth: '50%' }
}));
