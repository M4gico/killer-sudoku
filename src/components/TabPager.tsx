// Onglets côte à côte : les pages glissent à l'horizontale, par un appui dans la barre du bas ou en suivant le doigt.
// Navigateur Expo Router maison (routes, URL et bouton retour habituels) : le fondu de `Tabs` ne sait pas suivre un geste.
import {
  createBaseTabProps, createStandardRouterNavigator, TabRouter, unstable_useReconcileTabHistory, useIsFocused,
  type NavigatorContentProps
} from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/useTheme';
import { TabBar } from './TabBar';

/** Appui : easeInOut. Aller de Jouer à Profil passe devant Classement, d'où un peu plus de temps. */
const SLIDE = { easing: Easing.inOut(Easing.cubic) };
const slideMs = (pages: number) => 260 + 80 * pages;
/** Doigt levé : la page finit sa course en gardant la vitesse du geste, sans rebond. */
const SNAP = { stiffness: 380, damping: 39, mass: 1, overshootClamping: true };
/** Un geste vif change de page même s'il est court : on vise la position qu'il aurait atteinte après ce délai (s). */
const FLING = 0.18;
/** Au-delà de la première et de la dernière page, la page résiste. */
const EDGE = 0.25;

type Props = NavigatorContentProps<{ title?: string }, Record<string, never>, object, ReturnType<typeof createBaseTabProps>>;

function Page({ i, n, pos, focused, children }: { i: number; n: number; pos: SharedValue<number>; focused: boolean; children: React.ReactNode }) {
  // Web : une page hors de l'écran ne doit pas recevoir le focus du clavier (le navigateur ferait défiler jusqu'à elle).
  const hide = useAnimatedStyle(() => (
    Platform.OS === 'web' ? { visibility: Math.abs(pos.get() - i) < 1 ? 'visible' : 'hidden' } as ViewStyle : {}
  ));
  return (
    <Animated.View accessibilityElementsHidden={!focused} importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
      style={[{ position: 'absolute', top: 0, bottom: 0, left: `${100 * i / n}%`, width: `${100 / n}%` }, hide]}>
      {children}
    </Animated.View>
  );
}

function TabPagerContent({ state, descriptors, actions, routeNames, preload }: Props) {
  unstable_useReconcileTabHistory();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const shown = useIsFocused();   // faux pendant une partie, qui recouvre les onglets
  const index = routeNames.indexOf(state.routes[state.index].name), last = routeNames.length - 1;

  const pos = useSharedValue(index);   // page affichée, avec décimales pendant le glissement
  const from = useSharedValue(0);      // position et décalage du doigt à la prise du geste
  const grab = useSharedValue(0);
  const prev = useRef({ index, shown });
  const swiped = useRef(-1);           // page atteinte au doigt : elle est déjà en train de se caler
  const released = useRef(0);          // heure du dernier doigt levé après un glissement

  // Les pages voisines doivent exister avant le premier geste. Seulement celles qui manquent : `preload` change à chaque
  // mise à jour de l'état, tout précharger ici tournerait en boucle.
  useEffect(() => {
    routeNames.forEach(n => { if (!state.routes.some(r => r.name === n)) preload(n); });
  }, [routeNames, state.routes, preload]);

  useEffect(() => {
    const was = prev.current, bySwipe = swiped.current === index;
    prev.current = { index, shown };
    if (was.index === index) return;
    swiped.current = -1;
    if (bySwipe) return;
    // retour de partie vers un autre onglet : l'écran de partie s'en va déjà, pas de second mouvement dessous
    pos.set(was.shown ? withTiming(index, { ...SLIDE, duration: slideMs(Math.abs(index - was.index)) }) : index);
  }, [index, shown, pos]);

  const settle = (i: number) => { swiped.current = i; released.current = Date.now(); actions.navigate(routeNames[i]); };

  // Web : glisser à la souris depuis un bouton se termine par un clic sur ce bouton, qu'il faut avaler.
  // (Sur mobile, le geste annule l'appui tout seul.)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onClick = (e: MouseEvent) => { if (Date.now() - released.current < 80) { e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12], failOffsetY: [-12, 12], maxPointers: 1,
    onActivate: e => {
      'worklet';
      cancelAnimation(pos);
      from.set(pos.get());
      grab.set(e.translationX);
    },
    onUpdate: e => {
      'worklet';
      const p = from.get() - (e.translationX - grab.get()) / width;
      pos.set(p < 0 ? p * EDGE : p > last ? last + (p - last) * EDGE : p);
    },
    onDeactivate: e => {
      'worklet';
      const v = e.canceled ? 0 : -e.velocityX / width, base = Math.round(from.get());
      const to = Math.max(0, base - 1, Math.min(last, base + 1, Math.round(pos.get() + v * FLING)));
      pos.set(withSpring(to, { ...SNAP, velocity: v }));
      scheduleOnRN(settle, to);
    }
  });

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: -pos.get() * width }] }));
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      {/* Le geste est posé sur le cadre, qui ne bouge pas : la rangée, une fois décalée, n'est plus sous le doigt. */}
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <Animated.View style={[{ flex: 1, width: `${100 * routeNames.length}%` }, row]}>
            {routeNames.map((name, i) => {
              const r = state.routes.find(x => x.name === name);
              return r ? <Page key={name} i={i} n={routeNames.length} pos={pos} focused={i === index}>{descriptors[r.key].render()}</Page> : null;
            })}
          </Animated.View>
        </View>
      </GestureDetector>
      <TabBar names={routeNames} index={index} pos={pos} onPress={actions.navigate} />
    </View>
  );
}

export const TabPager = createStandardRouterNavigator(TabPagerContent, TabRouter, { createProps: createBaseTabProps });
