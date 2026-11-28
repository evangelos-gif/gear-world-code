import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { R, S, type Palette } from '@/theme';
import { Txt } from './ui';

/** How fast the names pass by, in points a second: slow enough to read each name. */
const SPEED = 38;
const SEP = '   ·   ';
const NATIVE = Platform.OS !== 'web';

/**
 * Store names that pass by slowly from right to left, like the Hub's Mega Stores banner (owner, 28/11/2026). A tap opens
 * the same page as the button; holding a finger on the names stops them, to read one. With "Reduce motion" or a screen
 * reader on, or when all the names fit, they stand still. A screen reader reads them once, as one line.
 */
export function StoreTicker({ label, names, C, hint, onPress }: {
  label: string;
  names: string[];
  C: Palette;
  hint: string;
  onPress: () => void;
}) {
  const [reduce, setReduce] = useState(false);
  const [reader, setReader] = useState(false);
  const [held, setHeld] = useState(false);
  // Only while Home is on the screen: on another tab the names wait where they are.
  const focused = useIsFocused();
  const [w, setW] = useState(0);
  const [trackW, setTrackW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const line = names.join(SEP) + SEP;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(v => { if (alive) setReduce(v); }).catch(() => undefined);
    // (The web copy, used only for previews, always answers "yes" here, so it is not asked there.)
    if (NATIVE) AccessibilityInfo.isScreenReaderEnabled().then(v => { if (alive) setReader(v); }).catch(() => undefined);
    const a = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    const b = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => { alive = false; a?.remove(); b?.remove(); };
  }, []);

  const fits = w > 0 && trackW > 0 && w <= trackW;
  const still = reduce || reader || fits;

  useEffect(() => {
    if (still || held || !focused || w <= 0) {
      if (still) x.setValue(0);
      return;
    }
    let alive = true;
    let anim: Animated.CompositeAnimation | null = null;
    // From where the names are now to one whole line to the left; then again from the start, without a jump.
    const run = (from: number) => {
      x.setValue(from);
      anim = Animated.timing(x, { toValue: -w, duration: ((w + from) / SPEED) * 1000, easing: Easing.linear, useNativeDriver: NATIVE });
      anim.start(({ finished }) => { if (finished && alive) run(0); });
    };
    x.stopAnimation(v => { if (alive) run(v > 0 || v <= -w ? 0 : v); });
    return () => { alive = false; anim?.stop(); };
  }, [still, held, focused, w, x]);

  if (!names.length) return null;
  // Enough copies of the line to fill the strip while one slides out.
  const copies = still ? 1 : Math.max(2, Math.ceil(trackW / Math.max(w, 1)) + 1);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label}: ${names.join(', ')}`} accessibilityHint={hint}
      onPress={onPress} onPressIn={() => setHeld(true)} onPressOut={() => setHeld(false)}
      style={[s.box, { backgroundColor: C.card, borderColor: C.border }]}>
      <Txt style={[s.label, { color: C.gold }]}>{label}</Txt>
      {reduce || reader ? (
        <Txt style={[s.names, s.wrap, { color: C.text }]}>{names.join(' · ')}</Txt>
      ) : (
        <View style={s.track} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
          onLayout={e => setTrackW(e.nativeEvent.layout.width)}>
          <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false}>
            <Animated.View style={[s.row, { transform: [{ translateX: x }] }]}>
              {Array.from({ length: copies }, (_, i) => (
                <Txt key={i} numberOfLines={1} style={[s.names, { color: C.text }]}
                  onLayout={i === 0 ? e => setW(e.nativeEvent.layout.width) : undefined}>
                  {line}
                </Txt>
              ))}
            </Animated.View>
          </ScrollView>
          {/* The names fade in and out at the two ends of the strip, instead of being cut. */}
          <LinearGradient pointerEvents="none" colors={[C.card, fade(C.card)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[s.edge, s.left]} />
          <LinearGradient pointerEvents="none" colors={[fade(C.card), C.card]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[s.edge, s.right]} />
        </View>
      )}
    </Pressable>
  );
}

/** The same colour, see-through ("#132238" → "#13223800"). */
const fade = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}00` : 'transparent');

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: S.sm, borderWidth: 1, borderRadius: R.md, paddingHorizontal: S.md, paddingVertical: S.sm, minHeight: 44 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '800' },
  track: { flex: 1, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  names: { fontSize: 15, lineHeight: 22, fontWeight: '700' },
  wrap: { flex: 1 },
  edge: { position: 'absolute', top: 0, bottom: 0, width: 18 },
  left: { left: 0 },
  right: { right: 0 }
});
