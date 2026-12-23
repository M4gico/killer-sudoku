// Barre d'onglets : une capsule posée sur le fond, dont la pastille glisse en même temps que les pages.
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COL } from '@/theme/useTheme';
import appJson from '../../app.json';
import { IconBars, IconGrid, IconUser } from './icons';
import { SegTabs } from './SegTabs';
import { T } from './ui';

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
const ITEMS = TABS.map(({ name, ...x }) => ({ key: name, ...x }));

export function TabBar({ index, live, onPress }: { index: number; live: boolean; onPress: (name: string) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ width: '100%', maxWidth: COL, paddingHorizontal: 16, paddingBottom: insets.bottom + 18 }}>
      <SegTabs items={ITEMS} index={index} live={live} height={54} onPress={name => { if (name !== TABS[index].name) onPress(name); }} />
      {/* Sous la capsule, au-dessus de la barre système. */}
      <T mono muted maxFontSizeMultiplier={1.2} accessibilityLabel={`Version ${VERSION}`}
        style={{ position: 'absolute', right: 16, bottom: insets.bottom + 3, fontSize: 10, lineHeight: 12, pointerEvents: 'none' }}>
        v{VERSION}
      </T>
    </View>
  );
}
