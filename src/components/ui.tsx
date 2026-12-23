// Briques d'interface communes : carte, texte, bouton, interrupteur, segments.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFace, separateFaces } from '@/theme/fonts';
import { cardShadow, hairline } from '@/theme/tokens';
import { COL, useTheme } from '@/theme/useTheme';

export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.c.panel, borderRadius: t.r.card, padding: 14 }, cardShadow(t), style]}>{children}</View>;
}

/** Texte courant en Inter, chiffres et titres en Cascadia Mono. digits : chiffres seuls, graisses de 100 à 900. */
export function T({ style, mono, digits, muted, ...p }: TextProps & { mono?: boolean; digits?: boolean; muted?: boolean }) {
  const t = useTheme();
  const fontFamily = digits ? t.f.digits : mono ? t.f.mono : t.f.body;
  const face = separateFaces ? fontFace(fontFamily, StyleSheet.flatten(style)?.fontWeight) : null;
  return <Text {...p} style={[{ color: muted ? t.c.muted : t.c.ink, fontFamily, fontSize: 16 }, style, face]} />;
}

/** Petit titre en capitales espacées (SÉRIE, GRILLE DU JOUR, NOTES DE LA CAGE…). */
export function Kick({ children, style, ...p }: TextProps & { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return (
    <T mono {...p} style={[{ fontSize: 11, lineHeight: 15, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 11 * 0.12, color: t.c.muted }, style]}>
      {children}
    </T>
  );
}

/** Étiquette des emplacements réservés : la fonction est dessinée mais n'existe pas encore. */
export function Soon({ style }: { style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ borderRadius: 999, backgroundColor: t.c.btn, paddingHorizontal: 7, paddingVertical: 1 }, style]}>
      <T style={{ fontSize: 10.5, lineHeight: 15, fontWeight: '600', color: t.c.muted2 }}>Bientôt</T>
    </View>
  );
}

/** Bouton rond de 44 px (retour, menu, réglages, fermer). */
export function RoundBtn({ label, onPress, children, flat, size = 44 }: { label: string; onPress: () => void; children: ReactNode; flat?: boolean; size?: number }) {
  const t = useTheme();
  return (
    <Btn onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={size < 44 ? 4 : 0} hoverStyle={{ backgroundColor: t.c.btnH }}
      style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: flat ? t.c.btn : t.c.panel }, !flat && hairline(t)]}>
      {children}
    </Btn>
  );
}

/** Grand bouton. kind : primary (encre pleine), accent (rouge), soft (gris), panel (carte claire). */
export function BigBtn({ label, onPress, kind = 'primary', height = 48, icon, style, textStyle, disabled, children }: {
  label?: string; onPress: () => void; kind?: 'primary' | 'accent' | 'soft' | 'panel'; height?: number; icon?: ReactNode;
  style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; disabled?: boolean; children?: ReactNode;
}) {
  const t = useTheme();
  const bg = { primary: t.c.primary, accent: t.c.accent, soft: t.c.btn, panel: t.c.panel }[kind];
  const fg = { primary: t.c.primaryInk, accent: t.c.accentInk, soft: t.c.ink, panel: t.c.ink }[kind];
  return (
    <Btn onPress={onPress} disabled={disabled} accessibilityRole="button" hoverStyle={{ opacity: 0.9 }}
      style={[{ height, borderRadius: t.r.btn, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8 },
        kind === 'panel' && hairline(t), style, disabled && { opacity: 0.4 }]}>
      {icon}
      {label ? <T numberOfLines={1} style={[{ fontSize: 16, fontWeight: kind === 'accent' ? '700' : '600', color: fg }, textStyle]}>{label}</T> : null}
      {children}
    </Btn>
  );
}

/** Fond de l'app ; en Netro, trame de points de 1,1 px tous les 16 px. */
export function Backdrop({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: t.c.bg, alignItems: 'center' },
      { backgroundImage: `radial-gradient(circle, ${t.c.tex} 1.1px, transparent 1.6px)`, backgroundSize: '16px 16px' } as ViewStyle, style]}>
      {children}
    </View>
  );
}

/** Vrai dans une page d'onglet. */
export const InTab = createContext(false);

/**
 * Écran en colonne (480 px au plus) qui tient dans la hauteur du téléphone. Le contenu ne défile que si l'écran est
 * vraiment trop petit (petit téléphone, très gros caractères) : rien ne doit devenir inaccessible.
 * Dans un onglet (`InTab`), le fond est celui de `TabPager`, il ne bouge pas avec la page.
 */
export function Screen({ children, gap = 10, bottom = 12 }: { children: ReactNode; gap?: number; bottom?: number }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const inTab = useContext(InTab);
  const content = (
    <ScrollView style={{ width: '100%', maxWidth: COL }} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, gap, paddingTop: Math.max(insets.top + 4, height < 740 ? 8 : 24), paddingHorizontal: 16, paddingBottom: bottom }}>
      {children}
    </ScrollView>
  );
  return inTab ? content : <Backdrop>{content}</Backdrop>;
}

/** Titre d'écran en capitales (SUDOK, CLASSEMENT, PROFIL). */
export function ScreenTitle({ children, dot }: { children: string; dot?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <T mono accessibilityRole="header" style={{ fontSize: 20, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 2.8 }}>{children}</T>
      {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.accent }} /> : null}
    </View>
  );
}

const APressable = Animated.createAnimatedComponent(Pressable);
/** Bouton : survol (web) et appui légèrement marqués, avec un passage court d'un état à l'autre. */
export function Btn({ style, hoverStyle, children, disabled, onPressIn, onPressOut, ...p }: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; hoverStyle?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const [pressed, setPressed] = useState(false);
  return (
    <APressable
      {...p}
      disabled={disabled}
      onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      onPressIn={e => { setPressed(true); onPressIn?.(e); }} onPressOut={e => { setPressed(false); onPressOut?.(e); }}
      style={{
        ...(Platform.OS === 'web' ? { cursor: disabled ? 'default' : 'pointer' } as ViewStyle : null),
        ...StyleSheet.flatten([style, hover && !disabled && hoverStyle]),
        transform: [{ scale: pressed && !disabled ? 0.97 : 1 }],
        transitionProperty: ['transform', 'backgroundColor', 'opacity'], transitionDuration: 120, transitionTimingFunction: 'ease-out'
      }}
    >
      {children}
    </APressable>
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
  const rSeg = t.r.pill, rBtn = t.r.pill;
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
