// Racine de l'app : thème, pile d'écrans (onglets → partie), et tout ce qui s'affiche par-dessus (tutoriel, feuilles, toast).
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Modals, Toast } from '@/components/Modals';
import { API_URL } from '@/online/config';
import { useWebKeyboard } from '@/state/effects';
import { leaveEnd } from '@/state/nav';
import { answerConfirm, boardAt, boot, closeModal, closeTuto, loadBoard, nameDismiss, refreshOnline, save, useStore } from '@/state/store';
import { fontAssets } from '@/theme/fonts';
import { ThemeContext, useResolvedTheme } from '@/theme/useTheme';
import { TutoScreen } from '@/tutorial/Tutorial';

SplashScreen.preventAutoHideAsync();
boot();   // avant le premier rendu : l'écran de partie doit savoir tout de suite s'il y a une partie à afficher

// Arrivée directe sur /partie (web) : l'accueil reste dessous, le bouton retour y mène.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const theme = useResolvedTheme();
  const tuto = useStore(s => s.tutoOpen);
  const modal = useStore(s => s.modal);
  useWebKeyboard(usePathname() === '/partie');

  useEffect(() => {
    if (fontError) console.warn('Chargement des polices impossible', fontError);
    if (fontsLoaded || fontError) SplashScreen.hide();
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    refreshOnline();
    loadBoard('daily');   // par défaut : meilleurs temps de la grille du jour
    // Classement et état de la grille du jour rafraîchis toutes les 30 s (seulement app au premier plan)
    const autoRefresh = () => {
      if (!API_URL || AppState.currentState !== 'active') return;
      loadBoard(null, true);
      if (useStore.getState().player) refreshOnline();
    };
    const iv = setInterval(autoRefresh, 30000);
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') { if (Date.now() - boardAt > 30000) autoRefresh(); }
      else save();   // app en arrière-plan : on sauvegarde (équivalent de beforeunload)
    });
    return () => { clearInterval(iv); sub.remove(); };
  }, []);

  // Android : le bouton retour ferme d'abord ce qui est par-dessus l'écran. Abonnement refait à chaque ouverture,
  // pour passer avant la navigation (le dernier abonné est servi en premier).
  useEffect(() => {
    if (!modal && !tuto) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (modal === 'confirm') answerConfirm(false);
      else if (modal === 'name') nameDismiss();
      else if (modal === 'end') leaveEnd();
      else if (modal) closeModal();
      else closeTuto();
      return true;
    });
    return () => sub.remove();
  }, [modal, tuto]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeContext.Provider value={theme}>
          <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
          <View style={{ flex: 1, overflow: 'hidden', backgroundColor: theme.c.bg }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.c.bg } }} />
            {tuto ? <TutoScreen /> : null}
            <Modals />
            <Toast />
          </View>
        </ThemeContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
