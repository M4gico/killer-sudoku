// Écran unique du jeu, comme le site : en-tête, grille du jour, plateau, pavé, notes de cage, classement.
// Disposition selon la largeur : 1 colonne (téléphone), 2 colonnes (tablette), 3 colonnes (grand écran).
import { useEffect, useRef } from 'react';
import { AppState, BackHandler, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Board } from '@/components/board/Board';
import { Modals, Toast } from '@/components/Modals';
import { DailyBox, Header, Leaderboard } from '@/components/Online';
import { CageNoteCard, HintCard, PadCard, StatusBar } from '@/components/Panel';
import { API_URL } from '@/online/config';
import { useGameClock, useWebKeyboard } from '@/state/effects';
import {
  answerConfirm, boardAt, boot, closeModal, closeTuto, loadBoard, nameDismiss, refreshOnline, save, toast, useStore
} from '@/state/store';
import { computeLayout, useTheme } from '@/theme/useTheme';
import { TutoBoard, TutoCard, TutoStatus, TutoStrip, useTutoLifecycle } from '@/tutorial/Tutorial';

export default function Game() {
  const t = useTheme();
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tuto = useStore(s => s.tutoOpen);
  const solo = !API_URL;
  const L = computeLayout(w, h, { solo, tuto });
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    boot();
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

  useGameClock();
  useWebKeyboard();
  useTutoLifecycle(tuto);

  // Tutoriel : on remonte en haut ; pendant la grille du jour, on prévient que le chrono continue.
  useEffect(() => {
    if (!tuto) return;
    scroll.current?.scrollTo({ y: 0, animated: true });
    const G = useStore.getState().G;
    if (G && G.daily && !G.finished) toast('Le chrono de la grille du jour continue pendant le tutoriel');
  }, [tuto]);

  // Android : le bouton retour ferme la fenêtre ouverte, puis le tutoriel.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = useStore.getState();
      if (s.modal === 'confirm') { answerConfirm(false); return true; }
      if (s.modal === 'name') { nameDismiss(); return true; }
      if (s.modal) { closeModal(); return true; }
      if (s.tutoOpen) { closeTuto(); return true; }
      return false;
    });
    return () => sub.remove();
  }, []);

  const { bw, cols } = L;
  const panelW = cols === 1 ? (tuto ? Math.max(bw, Math.min(w * 0.94, 400)) : bw) : 300;
  const showOnline = !solo && !tuto;

  const play = tuto ? (
    <View style={{ alignItems: 'center' }}><TutoStatus bw={bw} /><TutoBoard bw={bw} /><TutoStrip bw={bw} /></View>
  ) : (
    <View><StatusBar bw={bw} /><Board bw={bw} /></View>
  );
  const panel = tuto ? (
    <View style={{ width: panelW, gap: 14 }}><TutoCard /></View>
  ) : (
    <View style={{ width: panelW, gap: 14 }}><HintCard /><PadCard oneCol={cols === 1} bw={bw} /><CageNoteCard /></View>
  );
  const daily = showOnline ? <DailyBox /> : null;
  const gap = cols === 1 ? 14 : 16;

  let body: React.ReactNode;
  if (cols === 3) {
    body = (
      <View style={{ flexDirection: 'row', gap: 24, alignItems: 'stretch' }}>
        <View style={{ width: 290, gap }}>{daily}{showOnline ? <View style={{ flex: 1 }}><Leaderboard fill /></View> : null}</View>
        <View>{play}</View>
        <View>{panel}</View>
      </View>
    );
  } else if (cols === 2) {
    body = (
      <View style={{ width: bw + 24 + 300, gap }}>
        {daily}
        <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}>{play}{panel}</View>
        {showOnline ? <Leaderboard /> : null}
      </View>
    );
  } else {
    body = (
      <View style={{ width: bw, gap, alignItems: tuto ? 'center' : 'stretch' }}>
        {daily}{play}{panel}{showOnline ? <Leaderboard /> : null}
      </View>
    );
  }

  const headerW = Math.min(w, (cols === 3 ? bw + 670 : cols === 2 ? bw + 356 : bw + 32));
  return (
    <View style={{
      flex: 1, backgroundColor: t.c.bg,
      // Netro : trame de points de 1,1 px tous les 16 px
      ...(t.c.tex ? { backgroundImage: `radial-gradient(circle, ${t.c.tex} 1.1px, transparent 1.6px)`, backgroundSize: '16px 16px' } : {})
    }}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 32 + insets.bottom, alignItems: 'center' }}
        keyboardShouldPersistTaps="handled">
        <Header width={headerW} phone={L.phone} />
        <View style={{ paddingTop: 8, paddingHorizontal: cols === 1 ? 0 : 16 }}>{body}</View>
      </ScrollView>
      <Modals />
      <Toast />
    </View>
  );
}

