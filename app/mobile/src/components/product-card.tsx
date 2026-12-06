import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Product } from '@/lib/api';
import { formatDay, formatPrice } from '@/lib/format';
import { wordCut } from '@/lib/name-lines';
import { useSaved } from '@/lib/saved-context';
import { useI18n } from '@/i18n';
import { R, S, themed, useColors } from '@/theme';
import { Txt } from './ui';
import { WorldTag } from './world-tag';

export function StockLine({ inStock, checkRetailer, size = 'small' }: { inStock: boolean | null; checkRetailer?: boolean; size?: 'small' | 'body' }) {
  const s = useS();
  const C = useColors();
  const { t } = useI18n();
  // A price checked 14-30 days ago makes no stock claim (lessons L107).
  if (checkRetailer) {
    return (
      <View style={s.stock}>
        <Ionicons name="help-circle-outline" size={size === 'small' ? 16 : 20} color={C.blue} />
        <Txt v={size === 'small' ? 'small' : 'body'} style={s.flex}>{t('checkRetailer')}</Txt>
      </View>
    );
  }
  if (inStock === null) return null;
  // Icon + words, never colour alone.
  return (
    <View style={s.stock}>
      <Ionicons name={inStock ? 'checkmark-circle' : 'close-circle-outline'} size={size === 'small' ? 16 : 20} color={inStock ? C.blue : C.faint} />
      <Txt v={size === 'small' ? 'small' : 'body'} style={{ color: inStock ? C.text : C.faint }}>{inStock ? t('inStock') : t('outOfStock')}</Txt>
    </View>
  );
}

/**
 * The product card of the new look (7/12/2026, the Hub's card, lessons L282), in the search, the world pages and the
 * picks on Home: the picture, the Gear World, the name, the retailer, the price with the day it was checked, and two
 * buttons, "View product" (the product screen) and "+ Save" (My list). Saved shows "✓ Saved": a sign and a word,
 * never colour alone (L35). A list, never a basket: no quantity, no total (L101).
 */
// onImageError: the picks on Home leave out a product whose picture the retailer does not let the app show, as the Hub
// does (hub-look.js badImages), so the next product of its Gear World takes its place.
// nameLines: the lines for the name, cut at a whole word (the picks on Home: 2, as the Hub's small cards; elsewhere 3).
export function ProductCard({ product, showWorld, onImageError, nameLines = 3 }: {
  product: Product; showWorld?: boolean; onImageError?: () => void; nameLines?: 2 | 3;
}) {
  const s = useS();
  const C = useColors();
  const { t, locale } = useI18n();
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(product.key);
  const [nameWidth, setNameWidth] = useState(0);
  const price = formatPrice(product.price, product.currency, locale);
  const checked = product.checked ? t('cardChecked', { date: formatDay(product.checked, locale, 'short') }) : '';
  const open = () => router.push({ pathname: '/product', params: { key: product.key } });
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[product.name, price, product.retailer, checked].filter(Boolean).join('. ')}
        onPress={open}
        style={({ pressed }) => [s.main, pressed && s.pressed]}>
        <View style={s.imageBox}>
          {product.image ? (
            <Image source={{ uri: product.image }} style={s.image} contentFit="contain" transition={150} recyclingKey={product.key}
              onError={onImageError} />
          ) : <Ionicons name="pricetag-outline" size={36} color={C.faint} />}
        </View>
        <View style={s.body}>
          {showWorld ? <WorldTag worldKey={product.worldKey} name={product.worldName} /> : null}
          <Txt style={s.name} numberOfLines={nameLines} onLayout={e => setNameWidth(e.nativeEvent.layout.width)}>
            {nameWidth ? wordCut(product.name, nameWidth, NAME_SIZE, nameLines) : product.name}
          </Txt>
          {product.retailer ? <Txt v="small" numberOfLines={1}>{product.retailer}</Txt> : null}
          {price ? <Txt style={s.price}>{price}</Txt> : null}
          {checked ? <Txt v="small" style={s.checked}>{checked}</Txt> : null}
          <StockLine inStock={product.inStock} checkRetailer={product.checkRetailer} />
        </View>
      </Pressable>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('viewProduct')}: ${product.name}`} onPress={open}
          style={({ pressed }) => [s.btn, s.view, pressed && s.pressed]}>
          <Txt style={s.viewText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t('viewProduct')} →</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: saved }}
          accessibilityLabel={`${saved ? t('savedCard') : t('saveCard')}: ${product.name}`} onPress={() => toggle(product)}
          style={({ pressed }) => [s.btn, s.save, saved && s.saveOn, pressed && s.pressed]}>
          <Txt style={[s.saveText, saved && s.saveTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {saved ? t('savedCard') : t('saveCard')}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

const NAME_SIZE = 14;

const useS = themed(C => StyleSheet.create({
  card: { flex: 1, backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  main: { flex: 1 },
  pressed: { opacity: 0.85 },
  imageBox: { aspectRatio: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  body: { padding: S.md, paddingBottom: S.sm, gap: 4, flex: 1 },
  name: { fontSize: NAME_SIZE, lineHeight: 19, fontWeight: '700' },
  price: { fontSize: 18, fontWeight: '900', color: C.text, marginTop: 2 },
  checked: { color: C.faint },
  stock: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  // The two buttons of the Hub's card: at least 44 px high (L35), full width on the phone's two columns.
  actions: { paddingHorizontal: S.md, paddingBottom: S.md, gap: S.sm },
  btn: { minHeight: 44, borderRadius: R.md, paddingHorizontal: S.sm, alignItems: 'center', justifyContent: 'center' },
  view: { backgroundColor: C.goldFill },
  viewText: { color: C.onGold, fontSize: 14, fontWeight: '900' },
  save: { borderWidth: 1, borderColor: C.border, backgroundColor: 'transparent' },
  saveOn: { borderWidth: 2, borderColor: C.blue },
  saveText: { color: C.text, fontSize: 14, fontWeight: '800' },
  saveTextOn: { color: C.blue }
}));
