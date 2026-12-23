import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { Deals } from '@/components/deals';
import { Footer } from '@/components/footer';
import { Newsletter } from '@/components/newsletter';
import { Picks } from '@/components/picks';
import { SearchBox } from '@/components/search-box';
import { SeasonBanner } from '@/components/season-banner';
import { LanguageButton } from '@/components/language-button';
import { MegaStoresBar } from '@/components/mega-stores-bar';
import { RemindBar } from '@/components/remind-bar';
import { SearchAlertBar } from '@/components/search-alert-bar';
import { PushCard } from '@/components/push-card';
import { MegaStoresCard } from '@/components/mega-stores-card';
import { IPHONE_SET_COUNTRY, SHOWS_MEGA_STORES, useSettings } from '@/lib/settings-context';
import { COUNTRY_NAMES, isCountry } from '@/lib/client';
import { BrandBar, Chip, Screen, Txt } from '@/components/ui';
import { WorldCard } from '@/components/world-card';
import { useI18n } from '@/i18n';
import { activeDeals, DEALS_SHOWN, ukDay, type Target } from '@/lib/seasons';
import { useDeals } from '@/lib/use-deals';
import { usePicks } from '@/lib/use-picks';
import { dayPart } from '@/lib/warm';
import { INTERESTS } from '@/lib/worlds-meta';
import { useWorlds } from '@/lib/worlds-context';
import { MAX_WIDTH, R, S, themed, useColors } from '@/theme';

export default function Home() {
  const s = useS();
  const C = useColors();
  const { t, list } = useI18n();
  const { worlds, loading, refresh, find } = useWorlds();
  // The tab bar sits above the phone's own buttons (Android and iPhone), so the list needs no extra space at the bottom.
  const steps = list('steps');
  const scroll = useRef<ScrollViewInstance>(null);
  const places = useRef<Record<string, number>>({});
  // The Hub's deals: read when the app starts, and again when the person pulls down to refresh.
  const { deals, seasonsOn, loaded: dealsLoaded, reload: loadDeals } = useDeals();
  const { country } = useSettings();
  // «Picked from N Gear Worlds», the Hub's picks for the country (new look, 7/12/2026); away until the Hub has them.
  const { picks, reload: loadPicks } = usePicks();
  // "Good morning!" by the phone's own clock, checked again when the app comes back to the screen (Idea 17 Α).
  const [part, setPart] = useState(() => dayPart(new Date().getHours()));
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st === 'active') setPart(dayPart(new Date().getHours())); });
    return () => sub.remove();
  }, []);

  const today = ukDay(Date.now());
  const shownDeals = activeDeals(deals, today).slice(0, DEALS_SHOWN);
  const remember = (name: string) => (e: { nativeEvent: { layout: { y: number } } }) => { places.current[name] = e.nativeEvent.layout.y; };
  const goTo = (target: Target) => {
    if (typeof target === 'object') { router.push({ pathname: '/world/[key]', params: { key: target.world } }); return; }
    scroll.current?.scrollTo({ y: Math.max(0, (places.current[target] ?? 0) - S.sm), animated: true });
  };

  const pairs: (typeof worlds)[] = [];
  for (let i = 0; i < worlds.length; i += 2) pairs.push(worlds.slice(i, i + 2));

  return (
    <Screen>
      {/* The logo's "Gear" is white: the bar stays dark navy in both themes (1.0.3). */}
      <BrandBar style={s.topbar}>
        <Image source={require('@/assets/brand/logo-horizontal.png')} style={s.logo} contentFit="contain"
          accessibilityLabel="Gear World" />
        <LanguageButton />
      </BrandBar>
      <ScrollView
        ref={scroll}
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { refresh(); loadDeals(); loadPicks(); }} tintColor={C.gold} colors={[C.gold]} />}>
        <View style={s.inner}>
          <View style={s.hero}>
            <Txt v="eyebrow">{t('heroEyebrow')}</Txt>
            {/* "Good afternoon!" right above "What are you looking for?" (Idea 17 Α, 1.0.2). */}
            <Txt style={s.greet}>{t(part)}</Txt>
            <Txt v="title">{t('heroTitle1')} <Txt v="title" style={s.gold}>{t('heroTitle2')}</Txt></Txt>
            <Txt v="muted">{t('heroDesc')}</Txt>
            <SearchBox onSearch={q => router.push({ pathname: '/search', params: { q } })} tiles />
            {/* iPhone 1.0.4 (Apple-reviewer pass, 10/12/2026): the delivery country that decides the products, in plain
                sight under the search; a tap opens Settings, where it is chosen (1.0.7: one of the six countries). */}
            {IPHONE_SET_COUNTRY && isCountry(country) ? (
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/settings')} style={s.country}>
                <Txt v="small">{`${t('deliverTitle')}: ${COUNTRY_NAMES[country]} · ${t('settings')}`}</Txt>
              </Pressable>
            ) : null}
          </View>

          {/* As on the Hub's home page from Mon 7/12/2026 (owner 6/12/2026: «ΕΠΙΛΟΓΕΣ ΟΠΩΣ ΣΤΟ HUB», idea A, L282): the picks
              right under the search, 4 at a time, so the first screen shows products with their prices. */}
          {picks.worlds.length >= 2 ? (
            <View style={s.section}>
              <Picks picks={picks} />
            </View>
          ) : null}

          <SeasonBanner hasDeals={shownDeals.length > 0} dealsLoaded={dealsLoaded} seasonsOn={seasonsOn} onTarget={goTo} />

          {/* Mega Stores, high on Home with its own button (owner 27/11/2026); it opens the browser («Α»). On the iPhone
              (from 1.0.6, owner 18/12/2026) a plain bar with no retailer names in its place; 1.0.4 and 1.0.5 had nothing. */}
          {SHOWS_MEGA_STORES ? <MegaStoresCard /> : <MegaStoresBar />}
          <RemindBar />
          {/* «Ψάξε για μένα» (owner 23/12/2026): the saved searches, like «Θύμισέ μου». */}
          <SearchAlertBar />

          {shownDeals.length ? (
            <View style={s.section} onLayout={remember('deals')}>
              <Deals deals={shownDeals} day={today} />
            </View>
          ) : null}

          <View style={s.section} onLayout={remember('worlds')}>
            <Txt v="eyebrow">{t('choose')}</Txt>
            <Txt v="h2">{t('exploreWorlds')}</Txt>
            <View style={s.grid}>
              {pairs.map(row => (
                <View key={row.map(w => w.key).join('-')} style={s.row}>
                  {row.map(w => <WorldCard key={w.key} world={w} onPress={() => router.push({ pathname: '/world/[key]', params: { key: w.key } })} />)}
                  {row.length === 1 ? <View style={s.spacer} /> : null}
                </View>
              ))}
            </View>
          </View>

          <View style={s.section}>
            <Txt v="h2">{t('shopInterest')}</Txt>
            <Txt v="muted">{t('interestDesc')}</Txt>
            <View style={s.chips}>
              {INTERESTS.filter(i => find(i.world)).map(i => (
                <Chip key={i.label} label={t(i.label)}
                  onPress={() => router.push({ pathname: '/world/[key]', params: { key: i.world, category: i.category } })} />
              ))}
            </View>
          </View>

          <View style={[s.section, s.how]}>
            <Txt v="eyebrow">{t('howLabel')}</Txt>
            <Txt v="label">{t('howTitle')}</Txt>
            <View style={s.plain}>
              <Ionicons name="storefront-outline" size={20} color={C.gold} accessible={false} />
              <Txt style={s.flex}>{t('howWeSell')}</Txt>
            </View>
            {steps.map((step, i) => (
              <View key={step} style={s.step}>
                <View style={s.stepNo}><Txt style={s.stepNoText}>{i + 1}</Txt></View>
                <Txt style={s.stepText}>{step}</Txt>
              </View>
            ))}
            <View style={s.disclosure}>
              <Ionicons name="information-circle-outline" size={20} color={C.blue} />
              <Txt v="small" style={s.flex}>{t('disclosure')}</Txt>
            </View>
          </View>

          <View style={s.section} onLayout={remember('newsletter')}>
            <Newsletter />
          </View>

          <Footer />
        </View>
      </ScrollView>
      {/* «Ειδοποιήσεις Gear World» (owner 23/12/2026, 1.0.9): the one-time card, shown once per install. */}
      <PushCard />
    </Screen>
  );
}

const useS = themed(C => StyleSheet.create({
  topbar: { justifyContent: 'space-between' },
  logo: { width: 150, height: 46 },
  scroll: { paddingBottom: S.xxl },
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: S.lg, gap: S.xl, paddingTop: S.lg },
  hero: { gap: S.md },
  country: { minHeight: 44, justifyContent: 'center' },
  greet: { color: C.text, fontSize: 20, lineHeight: 26, fontWeight: '700', marginBottom: -S.sm },
  gold: { color: C.gold },
  section: { gap: S.md },
  grid: { gap: S.md },
  row: { flexDirection: 'row', gap: S.md },
  spacer: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  how: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, borderWidth: 1, borderColor: C.border },
  step: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  stepNo: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.goldFill, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { color: C.onGold, fontWeight: '800' },
  stepText: { flex: 1, fontWeight: '600' },
  disclosure: { flexDirection: 'row', gap: S.sm, marginTop: S.sm },
  plain: { flexDirection: 'row', gap: S.sm, alignItems: 'flex-start' },
  flex: { flex: 1 }
}));
