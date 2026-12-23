// Bloc-notes de la cage choisie (téléphone) : un tiroir collé en bas de l'écran de partie. Replié, il montre la note ;
// touché ou tiré vers le haut, il monte par-dessus les outils, avec son propre pavé (chiffres et opérations). Le clavier
// du téléphone ne s'ouvre jamais : rien ne pousse l'interface.
// Pas de voile : la grille et les touches restent actives. C'est l'écran qui ferme le tiroir quand on touche ailleurs
// (voir partie.tsx), sans retenir le toucher : la case ou la touche visée répond du premier coup.
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { closeNote, openNote, setCageNote, typeNote, useStore } from '@/state/store';
import { GAME_INSET, useTheme } from '@/theme/useTheme';
import { IconBackspace, IconReturn, IconSpace } from './icons';
import { useCageNote } from './Panel';
import { Btn, Kick, T } from './ui';
import { useSwallowClick } from './useSwallowClick';

const SPRING = { stiffness: 380, damping: 39, mass: 1, overshootClamping: true };
/** Position visée après un geste vif (s) : un petit coup de pouce suffit. */
const FLING = 0.18;
/** Poignée, ligne de titre, espace avant le texte, hauteur d'une ligne. */
const GRIP = 18, TITLE = 22, TITLE_GAP = 6, LINE = 22;
const HEADER = GRIP + TITLE + TITLE_GAP;
/** Contour rouge léger du tiroir. */
const EDGE = 1.5;
const PAD = 16, KEY_GAP = 4, KEY_MAX = 50;
const TAP = Platform.OS === 'web' ? 'Clique' : 'Touche';

/** Neuf colonnes, comme le pavé du jeu : chaque chiffre reste sous le même doigt. */
interface Key { ch: string | null; label: string; Icon?: ComponentType<{ color: string }> }
const KEYS: Key[][] = [
  [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => ({ ch: String(d), label: String(d) })),
  [
    { ch: '0', label: '0' }, { ch: '+', label: 'Plus' }, { ch: '−', label: 'Moins' }, { ch: '×', label: 'Fois' }, { ch: '÷', label: 'Divisé par' },
    { ch: '=', label: 'Égal' }, { ch: ' ', Icon: IconSpace, label: 'Espace' }, { ch: '\n', Icon: IconReturn, label: 'À la ligne' }, { ch: null, Icon: IconBackspace, label: 'Effacer le dernier signe' }
  ]
];

export function NotesDrawer({ width, peek, openH, bottom }: { width: number; peek: number; openH: number; bottom: number }) {
  const t = useTheme();
  const swallowClick = useSwallowClick();
  const { k, cage, note, canWrite } = useCageNote();
  const open = useStore(s => s.noteOpen) && canWrite;

  const travel = openH - peek, room = openH - HEADER - 2 * KEY_GAP;
  const keyH = Math.min(KEY_MAX, Math.floor((room - LINE - KEY_GAP) / 2));
  const lines = Math.max(1, Math.floor((room - 2 * keyH - KEY_GAP) / LINE));
  const peekLines = Math.floor((peek - HEADER) / LINE), oneLine = !open && peekLines < 1;
  const [textH, setTextH] = useState(0);
  // Montée au-dessus de la position repliée : 0 replié, travel ouvert.
  const lift = useSharedValue(0), grab = useSharedValue(0);

  useEffect(() => { lift.set(withSpring(open ? travel : 0, SPRING)); }, [open, travel, lift]);
  useEffect(() => closeNote, []);   // en quittant l'écran

  const pan = usePanGesture({
    enabled: canWrite, activeOffsetY: [-12, 12], failOffsetX: [-24, 24], maxPointers: 1,
    onActivate: e => {
      'worklet';
      cancelAnimation(lift);
      grab.set(e.translationY + lift.get());
    },
    onUpdate: e => {
      'worklet';
      lift.set(Math.min(travel, Math.max(0, grab.get() - e.translationY)));
    },
    onDeactivate: e => {
      'worklet';
      scheduleOnRN(swallowClick);
      const v = e.canceled ? 0 : -e.velocityY, aim = lift.get() + v * FLING;
      const toOpen = e.canceled ? open : aim > travel * (open ? 2 / 3 : 1 / 3);
      lift.set(withSpring(toOpen ? travel : 0, { ...SPRING, velocity: v }));
      if (toOpen !== open) scheduleOnRN(toOpen ? openNote : closeNote);
    }
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: travel - lift.get() }] }));
  const fade = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, lift.get() / travel)) }));

  const shown = note.trim();
  const empty = !cage ? 'Choisis une case pour noter sa cage.' : canWrite ? `${TAP} pour écrire une note…` : 'Aucune note sur cette cage.';
  const font = { fontSize: 16, lineHeight: LINE, includeFontPadding: false };
  const preview = <T numberOfLines={Math.max(1, peekLines)} style={[font, { color: shown ? t.c.ink : t.c.muted }, oneLine && { flex: 1 }]}>{shown || empty}</T>;

  return (
    // Le geste est posé à l'intérieur de la partie qui monte : son cadre doit la suivre, sinon Android laisse passer
    // les appuis faits au-dessus de la position repliée.
    <Animated.View style={[{ position: 'absolute', bottom: 0, alignSelf: 'center', width, height: openH + bottom }, slide]}>
      <GestureDetector gesture={pan}>
        <View style={{
          flex: 1, paddingHorizontal: PAD - EDGE, borderWidth: EDGE, borderBottomWidth: 0, borderColor: t.c.hintStrong,
          backgroundColor: t.c.panel, borderTopLeftRadius: t.r.card, borderTopRightRadius: t.r.card,
          boxShadow: open ? '0 -12px 30px rgba(0,0,0,0.08)' : undefined
        }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, marginTop: 8 - EDGE, marginBottom: 6, backgroundColor: t.c.off, alignSelf: 'center' }} />
          <View style={{ height: TITLE, marginBottom: TITLE_GAP, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            {oneLine ? preview : <Kick>Notes de la cage</Kick>}
            {open && note ? (
              <Btn onPress={() => setCageNote(k, '')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Supprimer la note">
                <T style={{ fontSize: 13, lineHeight: 18, fontWeight: '600', color: t.c.err }}>Supprimer</T>
              </Btn>
            ) : null}
          </View>
          {open ? (
            // note plus longue que la place : on garde la fin, là où l'on écrit
            <View style={{ height: lines * LINE, overflow: 'hidden' }}>
              {/* position absolue : sinon Android limite la hauteur du texte à celle du cadre */}
              <View onLayout={e => setTextH(e.nativeEvent.layout.height)}
                style={{ position: 'absolute', left: 0, right: 0, ...(textH > lines * LINE + 1 ? { bottom: 0 } : { top: 0 }) }}>
                <T accessibilityLiveRegion="polite" accessibilityLabel={`Note : ${shown || 'vide'}`} style={font}>
                  {note}<T style={[font, { color: t.c.accent }]}>|</T>{note ? null : <T muted style={font}> 1+7 2+6…</T>}
                </T>
              </View>
            </View>
          ) : oneLine ? null : preview}
          <Animated.View aria-hidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} pointerEvents={open ? 'auto' : 'none'}
            style={[{ position: 'absolute', left: GAME_INSET - EDGE, right: GAME_INSET - EDGE, bottom: bottom + KEY_GAP, gap: KEY_GAP }, fade]}>
            {KEYS.map((row, r) => (
              <View key={r} style={{ flexDirection: 'row', gap: KEY_GAP }}>
                {row.map(key => <NoteKey key={key.label} h={keyH} {...key} />)}
              </View>
            ))}
          </Animated.View>
          {!open && canWrite ? (
            <Pressable onPress={openNote} accessibilityRole="button" accessibilityLabel={`Notes de la cage, ${shown || 'vide'}`} accessibilityHint="Ouvre le bloc-notes"
              style={{ position: 'absolute', inset: 0 }} />
          ) : null}
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

/** Touche du bloc-notes. Garder la touche d'effacement enfoncée efface en continu. */
function NoteKey({ ch, Icon, label, h }: Key & { h: number }) {
  const t = useTheme();
  const repeat = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stop = () => clearInterval(repeat.current);
  useEffect(() => () => clearInterval(repeat.current), []);
  const digit = ch !== null && /\d/.test(ch);
  return (
    <Btn onPress={() => typeNote(ch)} onLongPress={ch === null ? () => { stop(); repeat.current = setInterval(() => typeNote(null), 70); } : undefined} onPressOut={stop}
      accessibilityRole="button" accessibilityLabel={label} hoverStyle={{ backgroundColor: t.c.btnH }}
      style={{ flex: 1, height: h, borderRadius: t.r.pad, backgroundColor: digit ? t.c.btn : t.c.tool, alignItems: 'center', justifyContent: 'center' }}>
      {Icon ? <Icon color={t.c.ink} /> : <T mono style={{ fontSize: 21, lineHeight: 26, fontWeight: '600' }}>{ch}</T>}
    </Btn>
  );
}
