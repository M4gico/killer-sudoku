// Onglets : un appui dans la barre du bas change de page, avec un court glissé et un fondu. Aucun geste du doigt.
// Navigateur Expo Router maison (routes, URL et bouton retour habituels) : les pages sont superposées, seules la page
// quittée et celle qui arrive bougent.
import {
  createBaseTabProps, createStandardRouterNavigator, TabRouter, unstable_useReconcileTabHistory, useIsFocused,
  type NavigatorContentProps
} from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { COL } from '@/theme/useTheme';
import { glide, PAGE, PAGE_SHIFT, pageOpacity } from './slide';
import { TabBar, TABS } from './TabBar';
import { Backdrop, InTab } from './ui';

type Props = NavigatorContentProps<{ title?: string }, Record<string, never>, object, ReturnType<typeof createBaseTabProps>>;

function Page({ i, index, live, children }: { i: number; index: number; live: boolean; children: ReactNode }) {
  const focused = i === index;
  const { width } = useWindowDimensions();
  const shift = Math.min(width, COL) * PAGE_SHIFT;
  const at = useSharedValue(focused ? 0 : 1);   // 0 : affichée ; 1 : partie à droite ; -1 : partie à gauche
  const prev = useRef({ index, live });
  useEffect(() => {
    const was = prev.current;
    prev.current = { index, live };
    if (was.index === index) return;
    // retour de partie vers un autre onglet : l'écran de partie s'en va déjà, pas de second mouvement dessous
    if (!was.live) { at.set(focused ? 0 : 1); return; }
    const dir = Math.sign(index - was.index);
    if (focused) {
      if (Math.abs(at.get()) > 0.99) at.set(dir);   // cachée : elle arrive du côté de son onglet ; sinon elle repart d'où elle est
      at.set(glide(0, PAGE, 1));
    } else if (i === was.index) at.set(glide(-dir, PAGE, 1));
    // les autres ne bougent pas : de Jouer à Profil, Classement ne se montre pas
  }, [i, index, live, focused, at]);
  const move = useAnimatedStyle(() => {
    const x = at.get(), opacity = pageOpacity(x);
    return {
      opacity, transform: [{ translateX: x * shift }],
      // Web : une page cachée ne doit pas recevoir le focus du clavier.
      ...(Platform.OS === 'web' ? { visibility: opacity > 0 || focused ? 'visible' : 'hidden' } as ViewStyle : null)
    };
  });
  return (
    <InTab.Provider value={true}>
      {/* needsOffscreenAlphaCompositing : Android efface la page d'un bloc, sans laisser voir les cartes à travers les textes. */}
      <Animated.View accessibilityElementsHidden={!focused} importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'} needsOffscreenAlphaCompositing
        style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', pointerEvents: focused ? 'auto' : 'none' }, move]}>
        {children}
      </Animated.View>
    </InTab.Provider>
  );
}

function TabPagerContent({ state, descriptors, actions, preload }: Props) {
  unstable_useReconcileTabHistory();
  const live = useIsFocused();   // faux pendant une partie, qui recouvre les onglets
  const current = state.routes[state.index].name, index = TABS.findIndex(x => x.name === current);

  // Les pages voisines doivent exister avant le premier changement. Seulement celles qui manquent : `preload` change à chaque
  // mise à jour de l'état, tout précharger ici tournerait en boucle.
  useEffect(() => {
    TABS.forEach(x => { if (!state.routes.some(r => r.name === x.name)) preload(x.name); });
  }, [state.routes, preload]);

  return (
    // Le fond est ici et non dans les pages : il ne bouge pas, et les pages superposées restent transparentes.
    <Backdrop>
      <View style={{ flex: 1, width: '100%', overflow: 'hidden' }}>
        {TABS.map((x, i) => {
          const r = state.routes.find(y => y.name === x.name);
          return r ? <Page key={x.name} i={i} index={index} live={live}>{descriptors[r.key].render()}</Page> : null;
        })}
      </View>
      <TabBar index={index} live={live} onPress={actions.navigate} />
    </Backdrop>
  );
}

export const TabPager = createStandardRouterNavigator(TabPagerContent, TabRouter, { createProps: createBaseTabProps });
