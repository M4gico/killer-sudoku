// Barre d'onglets : icône, libellé, et un point rouge qui glisse sous l'onglet affiché en même temps que les pages.
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COL, useTheme } from '@/theme/useTheme';
import appJson from '../../app.json';
import { IconBars, IconGrid, IconUser } from './icons';
import { Btn, T } from './ui';

/**
 * Version de l'app, à changer dans app.json (et package.json). Lue dans le fichier et non par `expo-constants`, dont la
 * valeur web est figée à la compilation : le cache de Metro garderait l'ancienne version.
 */
const VERSION = appJson.expo.version;

/** Les onglets, de gauche à droite : fichier de `src/app/(tabs)`, libellé, icône. */
export const TABS = [
  { name: 'index', label: 'Jouer', Icon: IconGrid },
  { name: 'classement', label: 'Classement', Icon: IconBars },
  { name: 'profil', label: 'Profil', Icon: IconUser }
];

export function TabBar({ names, index, pos, onPress }: {
  names: string[]; index: number; pos: SharedValue<number>; onPress: (name: string) => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const last = names.length - 1;
  // Voie large d'un onglet : 100 % de translation = un onglet. Le point reste dans la barre quand la page résiste au bord.
  const lane = useAnimatedStyle(() => ({ transform: [{ translateX: `${Math.max(0, Math.min(last, pos.get())) * 100}%` }] }));
  return (
    <View style={{ alignItems: 'center', backgroundColor: t.c.panel, borderTopWidth: 1, borderTopColor: t.c.thin, paddingTop: 4, paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 16) }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', width: '100%', maxWidth: COL }}>
        {names.map((name, i) => {
          const tab = TABS.find(x => x.name === name);
          if (!tab) return null;
          const on = i === index, color = on ? t.c.ink : t.c.muted;
          return (
            <Btn key={name} onPress={() => { if (!on) onPress(name); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label}
              style={{ flex: 1, height: 58, paddingBottom: 7, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
              <tab.Icon color={color} />
              <T style={{ fontSize: 11.5, lineHeight: 15, fontWeight: '600', color }}>{tab.label}</T>
            </Btn>
          );
        })}
        <Animated.View style={[{ position: 'absolute', left: 0, bottom: 4, width: `${100 / names.length}%`, alignItems: 'center', pointerEvents: 'none' }, lane]}>
          <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: t.c.accent }} />
        </Animated.View>
      </View>
      {/* Coin bas droit, au-dessus de la barre système ; taille plafonnée pour ne pas toucher le libellé « Profil ». */}
      <T mono muted maxFontSizeMultiplier={1.2} accessibilityLabel={`Version ${VERSION}`}
        style={{ position: 'absolute', right: 8, bottom: insets.bottom + 2, fontSize: 10, lineHeight: 12, pointerEvents: 'none' }}>
        v{VERSION}
      </T>
    </View>
  );
}
