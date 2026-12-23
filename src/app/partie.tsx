// Partie en plein écran : barre du haut, grille, pavé, outils et notes de cage. Rien ne défile.
// Sur grand écran, l'indice et les notes de cage passent dans un volet à droite de la grille.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Board } from '@/components/board/Board';
import { NotesDrawer } from '@/components/NotesDrawer';
import { CageNotes, GameHeader, HintCard, HintSheet, Pad, useHint } from '@/components/Panel';
import { SelectionPanel } from '@/components/SelectionPanel';
import { Backdrop, Card } from '@/components/ui';
import { useGameClock } from '@/state/effects';
import { goHome } from '@/state/nav';
import { clearHint, closeNote, save, useStore } from '@/state/store';
import { gameLayout, HEAD, SIDE, useSelStyle } from '@/theme/useTheme';

export default function GameScreen() {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { space } = useSelStyle();
  const trySel = useStore(s => s.modal === 'selection');
  const [peek, setPeek] = useState(false);   // curseur « Espace sections » tenu : le panneau s'efface pour montrer l'écran
  const noteOpen = useStore(s => s.noteOpen);
  const base = gameLayout(w, h, insets);
  const L = trySel && !base.wide && !peek ? base : gameLayout(w, h, insets, space);
  const hintOpen = !!useHint();
  const empty = useStore(s => !s.G && !s.generating);

  useGameClock();
  useFocusEffect(useCallback(() => { if (empty) goHome(); }, [empty]));   // rien à jouer (lien direct, partie abandonnée)
  useEffect(() => save, []);   // en quittant l'écran

  // Android : le bouton retour ferme l'indice avant de quitter la partie
  useEffect(() => {
    if (!hintOpen || L.wide) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { clearHint(); return true; });
    return () => sub.remove();
  }, [hintOpen, L.wide]);

  useEffect(() => {
    if (!noteOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeNote(); return true; });
    return () => sub.remove();
  }, [noteOpen]);

  return (
    <Backdrop>
      {/* Toucher hors du bloc-notes le ferme. On répond « false » : le toucher n'est pas retenu, la case ou la touche visée agit. */}
      <View onStartShouldSetResponderCapture={() => { closeNote(); return false; }}
        style={{ flex: 1, alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', gap: 24, paddingTop: L.top, paddingBottom: L.bottom }}>
        <View style={{ width: L.colW, alignItems: 'center' }}>
          <GameHeader width={L.colW} />
          <View style={{ marginVertical: L.gap }}><Board bw={L.bw} /></View>
          <Pad width={L.colW} keyH={L.keyH} toolH={L.toolH} gap={L.gap} />
        </View>
        {L.wide ? (
          <View style={{ width: SIDE, paddingTop: HEAD + L.gap, gap: 14 }}>
            {trySel ? <SelectionPanel width={SIDE} height={null} bottom={0} peek={false} onPeek={setPeek} /> : <><HintCard /><Card><CageNotes /></Card></>}
          </View>
        ) : null}
      </View>
      {L.wide ? null : <NotesDrawer width={L.colW} peek={L.notesH} openH={L.noteOpenH} bottom={L.bottom} />}
      {L.wide ? null : trySel ? <SelectionPanel width={L.colW} height={base.sheetH} bottom={base.bottom} peek={peek} onPeek={setPeek} /> : <HintSheet width={L.colW} height={L.sheetH} bottom={L.bottom} />}
    </Backdrop>
  );
}
