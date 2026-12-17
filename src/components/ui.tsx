// Briques d'interface communes : carte, texte, bouton, interrupteur, segments.
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';

import { cardShadow } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.c.panel, borderRadius: t.r.card, padding: 14 }, cardShadow(t), style]}>{children}</View>;
}

/** Texte à la couleur d'encre et dans la police du style. mono : chasse fixe en Netro. */
export function T({ style, mono, muted, ...p }: TextProps & { mono?: boolean; muted?: boolean }) {
  const t = useTheme();
  return <Text {...p} style={[{ color: muted ? t.c.muted : t.c.ink, fontFamily: mono ? t.f.mono : t.f.body, fontSize: 16 }, style]} />;
}

/** Petit titre de carte (CLASSEMENT, NOTES DE LA CAGE…). */
export function CardTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return (
    <T mono style={[{ fontSize: 12.8, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 12.8 * (t.f.netro ? 0.12 : 0.08), color: t.c.muted }, style]}>
      {children}
    </T>
  );
}

/** Bouton : survol (web) et appui légèrement marqués, comme sur le site. */
export function Btn({ style, hoverStyle, children, disabled, ...p }: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; hoverStyle?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      {...p}
      disabled={disabled}
      onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      style={({ pressed }) => [
        Platform.OS === 'web' && ({ cursor: disabled ? 'default' : 'pointer' } as ViewStyle),
        style, hover && !disabled && hoverStyle, pressed && !disabled && { transform: [{ scale: 0.97 }] }
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Switch({ on }: { on: boolean }) {
  const t = useTheme();
  return (
    <View style={{ width: 36, height: 20, borderRadius: 99, backgroundColor: on ? t.c.accent : t.c.thin }}>
      <View style={{ position: 'absolute', top: 2, left: on ? 18 : 2, width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff' }} />
    </View>
  );
}

export function Seg<K extends string>({ items, value, onChange, style, itemStyle }: {
  items: { key: K; label: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>; itemStyle?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const rSeg = t.f.netro ? 999 : 8, rBtn = t.f.netro ? 999 : 6;
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: t.c.btn, borderRadius: rSeg, padding: 3, gap: 2 }, style]}>
      {items.map(it => {
        const on = it.key === value;
        return (
          <Btn key={it.key} onPress={() => onChange(it.key)}
            style={[{ borderRadius: rBtn, paddingVertical: 4, paddingHorizontal: 9, alignItems: 'center' },
              on && { backgroundColor: t.c.panel, boxShadow: '0 1px 3px rgba(0,0,0,0.15)' }, itemStyle]}>
            <T style={{ fontSize: 12.5, fontWeight: '600', color: on ? t.c.ink : t.c.muted }}>{it.label}</T>
          </Btn>
        );
      })}
    </View>
  );
}

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' }
});
