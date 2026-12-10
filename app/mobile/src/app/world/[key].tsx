import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProductCard } from '@/components/product-card';
import { Deals } from '@/components/deals';
import { ImageShade, TEXT_ON_PICTURE } from '@/components/image-shade';
import { SearchBox } from '@/components/search-box';
import { Button, Chip, Dropdown, ErrorBox, Loading, Screen, TopBar, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { errorKey, worldProducts, type Product, type SortKey } from '@/lib/api';
import { openInBrowser } from '@/lib/open';
import { rememberProducts } from '@/lib/product-cache';
import { useSettings } from '@/lib/settings-context';
import { DarkScope } from '@/lib/theme-context';
import { apiSlug, categoriesFor } from '@/lib/site-categories';
import { activeDeals, ukDay } from '@/lib/seasons';
import { useDeals } from '@/lib/use-deals';
import { worldDescription, worldImage, worldTitle } from '@/lib/worlds-meta';
import { useWorlds } from '@/lib/worlds-context';
import { MAX_WIDTH, R, S, themed } from '@/theme';

const SORTS: { key: SortKey; label: 'sortFeatured' | 'sortPriceAsc' | 'sortPriceDesc' | 'sortNewest' }[] = [
  { key: 'featured', label: 'sortFeatured' },
  { key: 'price-asc', label: 'sortPriceAsc' },
  { key: 'price-desc', label: 'sortPriceDesc' },
  { key: 'newest', label: 'sortNewest' }
];

export default function WorldScreen() {
  const s = useS();
  const { t, list } = useI18n();
  const params = useLocalSearchParams<{ key: string; category?: string }>();
  const { find, loading: worldsLoading } = useWorlds();
  const { deals } = useDeals();
  // A new delivery country (Settings, 1.0.2) loads the world again.
  const { country } = useSettings();
  // Android draws the app behind its own buttons at the bottom: the list ends above them (owner, 4/11/2026).
  const bottom = useSafeAreaInsets().bottom;
  const world = find(String(params.key ?? ''));

  const [category, setCategory] = useState(String(params.category ?? ''));
  const [sort, setSort] = useState<SortKey>('featured');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<'' | 'busyError' | 'loadError'>('');
  const request = useRef(0);

  const load = useCallback(async (pageNo: number) => {
    if (!world) return;
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      // A home-screen link may use the Hub's name for a category: the site gets the name it understands.
      const r = await worldProducts(world, { search, category: apiSlug(world.key, category) ?? '', sort, page: pageNo, limit: 24 });
      if (id !== request.current) return;
      rememberProducts(r.products);
      setItems(prev => (pageNo === 1 ? r.products : [...prev, ...r.products.filter(p => !prev.some(x => x.key === p.key))]));
      setPage(pageNo);
      setTotal(r.total);
      setHasMore(r.hasMore);
    } catch (e) {
      if (id === request.current) setError(errorKey(e));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [world, search, category, sort, country]);

  useEffect(() => { load(1); }, [load]);

  if (!world) {
    return (
      <Screen>
        <TopBar />
        {worldsLoading ? <Loading /> : <ErrorBox message={t('loadError')} />}
      </Screen>
    );
  }

  const title = worldTitle(world, list('worldTitles'));
  const categories = categoriesFor(world);
  // This world's deals from the Hub (owner, 4/11/2026: the offers should be on the world pages too).
  const today = ukDay(Date.now());
  const worldDeals = activeDeals(deals, today).filter(d => d.sites.includes(world.key)).slice(0, 4);
  const desc = worldDescription(world, list('worldDescriptions'));

  const header = (
    <View style={s.header}>
      <View style={s.hero}>
        <Image source={{ uri: worldImage(world.key) }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <ImageShade />
        {/* White text on the dark picture in both themes (it was dark on dark in Light, 1.0.4 reviewer pass). */}
        <DarkScope>
          <View style={s.heroText}>
            <Txt v="eyebrow" style={TEXT_ON_PICTURE}>{world.name}</Txt>
            <Txt v="title" style={TEXT_ON_PICTURE}>{title}</Txt>
            {desc ? <Txt style={TEXT_ON_PICTURE}>{desc}</Txt> : null}
          </View>
        </DarkScope>
      </View>
      <Button kind="secondary" icon="open-outline" label={t('visitSite', { site: world.domain })} hint={t('opensBrowser')}
        onPress={() => openInBrowser(`${world.base}/`)} />
      {worldDeals.length ? <Deals compact deals={worldDeals} day={today} /> : null}
      <SearchBox key={world.key} placeholder={t('searchIn', { world: title })} onSearch={v => setSearch(v)} />
      {search ? <Chip label={`× ${search}`} selected onPress={() => setSearch('')} /> : null}
      {categories.length > 0 ? (
        <Dropdown label={t('category')} value={apiSlug(world.key, category) ?? ''}
          options={[{ value: '', label: t('allProducts') }, ...categories.map(c => ({ value: c.slug, label: c.name }))]}
          onChange={setCategory} />
      ) : null}
      <Dropdown label={t('sortLabel')} value={sort} options={SORTS.map(o => ({ value: o.key, label: t(o.label) }))} onChange={setSort} />
      {!loading || page > 1 ? <Txt v="small" accessibilityLiveRegion="polite">{t('worldProducts', { count: total })}</Txt> : null}
      {error && items.length === 0 ? <ErrorBox message={t(error)} onRetry={() => load(1)} /> : null}
      {loading && page === 1 && items.length === 0 ? <Loading /> : null}
      {!loading && !error && items.length === 0 ? <Txt v="muted">{t('noProducts')}</Txt> : null}
    </View>
  );

  const footer = hasMore && items.length > 0 ? (
    <View style={s.more}>
      {error ? <Txt v="small" style={s.err}>{t(error)}</Txt> : null}
      <Button kind="secondary" label={t('loadMore')} busy={loading} onPress={() => load(page + 1)} />
    </View>
  ) : undefined;

  return (
    <Screen>
      <TopBar title={title} />
      <FlatList
        data={items}
        keyExtractor={p => p.key}
        numColumns={2}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        columnWrapperStyle={s.colWrap}
        contentContainerStyle={[s.list, { paddingBottom: S.xxl + bottom }]}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <View style={s.cell}><ProductCard product={item} /></View>}
      />
    </Screen>
  );
}

const useS = themed(C => StyleSheet.create({
  list: { paddingHorizontal: S.lg, paddingBottom: S.xxl, gap: S.md, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  header: { gap: S.md, paddingTop: S.lg, paddingBottom: S.sm },
  hero: { minHeight: 190, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.cardHigh },
  heroText: { flex: 1, justifyContent: 'flex-end', padding: S.lg, gap: S.xs },
  colWrap: { gap: S.md },
  cell: { flex: 1, maxWidth: '50%' },
  more: { paddingTop: S.lg, gap: S.sm },
  err: { color: C.blue }
}));
