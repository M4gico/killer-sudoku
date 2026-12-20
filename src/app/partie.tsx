// Partie en plein écran : barre du haut, grille, pavé et outils. Rien ne défile.
// Sur grand écran, l'indice et les notes de cage passent dans un volet à droite de la grille.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Board } from '@/components/board/Board';
import { CageNotes, GameHeader, HintCard, HintSheet, Pad, useHint } from '@/components/Panel';
import { SelectionPanel } from '@/components/SelectionPanel';
import { Backdrop, Card } from '@/components/ui';
import { useGameClock } from '@/state/effects';
import { goHome } from '@/state/nav';
import { clearHint, save, useStore } from '@/state/store';
import { gameLayout, SIDE, useSelStyle } from '@/theme/useTheme';

export default function GameScreen() {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { space } = useSelStyle();
  const trySel = useStore(s => s.modal === 'selection');
  const [peek, setPeek] = useState(false);   // curseur « Espace sections » tenu : le panneau s'efface pour montrer l'écran
  const base = gameLayout(w, h, insets);
  const tuning = trySel && !base.wide;
  const L = tuning && !peek ? base : gameLayout(w, h, insets, space);
  const hintOpen = !!useHint();
  // pendant les essais, la grille remonte pour laisser la place aux réglages
  const up = Math.min(base.top, Math.max(insets.top + 4, 8)), top = tuning && !peek ? up : L.top;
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

  return (
    <Backdrop>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 24, paddingTop: top, paddingBottom: L.bottom }}>
        <View style={{ width: L.colW, alignItems: 'center' }}>
          <GameHeader width={L.colW} />
          <View style={{ marginTop: L.headGap, marginBottom: L.padGap }}><Board bw={L.bw} /></View>
          <Pad width={L.colW} keyH={L.keyH} toolH={L.toolH} gap={L.toolGap} />
        </View>
        {L.wide ? (
          <View style={{ width: SIDE, paddingTop: 72, gap: 14 }}>
            {trySel ? <SelectionPanel width={SIDE} height={null} bottom={0} auto={base.padGap} peek={false} onPeek={setPeek} /> : <><HintCard /><Card><CageNotes /></Card></>}
          </View>
        ) : null}
      </View>
      {L.wide ? null : trySel ? <SelectionPanel width={L.colW} height={base.sheetH + base.top - up} bottom={base.bottom} auto={base.padGap} peek={peek} onPeek={setPeek} /> : <HintSheet width={L.colW} height={L.sheetH} bottom={L.bottom} />}
    </Backdrop>
  );
}
