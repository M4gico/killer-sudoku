// Choix en capsule avec une pastille qui glisse : barre d'onglets et choix du classement.
import { useEffect, useRef, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { hairline } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { glide, LEAD, stretchTime, TRAIL } from './slide';
import { Btn, T } from './ui';

export interface SegItem<K extends string> { key: K; label: string; Icon?: (p: { size?: number; color: string }) => ReactNode }

const FILL: ViewStyle = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 };

function Label({ item, color }: { item: SegItem<string>; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      {item.Icon ? <item.Icon color={color} /> : null}
      <T numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: item.Icon ? 11.5 : 13, lineHeight: item.Icon ? 15 : 18, fontWeight: '600', color }}>{item.label}</T>
    </View>
  );
}

/** live : faux quand la capsule est cachée, la pastille change alors de place sans glisser. */
export function SegTabs<K extends string>({ items, index, height, onPress, live = true }: {
  items: SegItem<K>[]; index: number; height: number; onPress: (key: K) => void; live?: boolean;
}) {
  const t = useTheme();
  const n = items.length;
  const left = useSharedValue(index), right = useSharedValue(index);   // bords de la pastille, en nombre d'onglets
  const prev = useRef({ index, live });

  useEffect(() => {
    const was = prev.current;
    prev.current = { index, live };
    if (was.index === index) return;
    if (!was.live) { left.set(index); right.set(index); return; }
    const k = stretchTime(was.index, index), forward = index > was.index;
    left.set(glide(index, forward ? TRAIL : LEAD, k));
    right.set(glide(index, forward ? LEAD : TRAIL, k));
  }, [index, live, left, right]);

  // Pastille = zone commune à deux capsules larges comme la rangée : `a` donne le bord gauche, `b` le bord droit. Elle
  // change ainsi de largeur par simples translations, sans recalcul de mise en page, et ses bouts restent ronds.
  // Dedans, la rangée de libellés clairs (`c`) reste immobile à l'écran : seul ce que la pastille recouvre s'éclaircit.
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: `${100 * Math.max(0, left.get() / n)}%` }] }));
  const b = useAnimatedStyle(() => {
    const l = Math.max(0, left.get() / n), r = Math.min(1, (right.get() + 1) / n);
    return { transform: [{ translateX: `${100 * (r - 1 - l)}%` }] };
  });
  const c = useAnimatedStyle(() => ({ transform: [{ translateX: `${100 * (1 - Math.min(1, (right.get() + 1) / n))}%` }] }));
  const round: ViewStyle = { ...FILL, borderRadius: height / 2, overflow: 'hidden' };

  return (
    <View style={[{ padding: 4, borderRadius: 999, backgroundColor: t.c.panel }, hairline(t)]}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', height }}>
        {items.map((it, i) => (
          <Btn key={it.key} onPress={() => onPress(it.key)} accessibilityRole="tab" aria-selected={i === index} accessibilityLabel={it.label} hitSlop={4}
            style={{ flex: 1, height, borderRadius: 999 }}>
            <Label item={it} color={t.c.muted} />
          </Btn>
        ))}
        <Animated.View aria-hidden style={[round, { pointerEvents: 'none' }, a]}>
          <Animated.View style={[round, { backgroundColor: t.c.primary }, b]}>
            <Animated.View style={[FILL, { flexDirection: 'row' }, c]}>
              {items.map(it => <Label key={it.key} item={it} color={t.c.primaryInk} />)}
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}
