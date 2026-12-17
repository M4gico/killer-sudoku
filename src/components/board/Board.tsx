// Plateau de killer sudoku : cases, lignes et pointillés de cages (SVG), sommes, notes, surbrillances,
// animations (erreur, vague de victoire) et écrans « Génération… » / « Pause ».
import { memo, useEffect, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { cagePathD, cageIndex, colorCages, computeConflicts, gridLines, isPeer } from '@/games/killer/game';
import { colOf, rowOf } from '@/games/sudoku/grid';
import { select, togglePause, useStore } from '@/state/store';
import { alpha, cardShadow, type Theme } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Btn, T } from '../ui';

const LINES = gridLines();

interface CellProps {
  i: number; cs: number; bw: number; bg: string; v: number; notes: number; hl: number;
  valColor: string; valWeight: '400' | '500' | '700'; noteColor: string; hlColor: string;
  flashKey: number; waveKey: number; errBg: string; sameBg: string; t: Theme;
}

const Cell = memo(function Cell(p: CellProps) {
  const r = rowOf(p.i), c = colOf(p.i);
  const flash = useSharedValue(0), scale = useSharedValue(1), wave = useSharedValue(0);

  useEffect(() => {
    if (!p.flashKey) return;
    // case qui s'allume en rouge pâle : maintenu 60 % du temps puis s'efface (1,6 s)
    flash.value = 1;
    flash.value = withDelay(960, withTiming(0, { duration: 640 }));
  }, [p.flashKey, flash]);

  useEffect(() => {
    if (!p.waveKey) return;
    const d = (r + c) * 28;
    scale.value = withDelay(d, withSequence(withTiming(0.82, { duration: 360, easing: Easing.inOut(Easing.ease) }), withTiming(1, { duration: 540, easing: Easing.inOut(Easing.ease) })));
    wave.value = withDelay(d, withSequence(withTiming(1, { duration: 360 }), withTiming(0, { duration: 540 })));
  }, [p.waveKey, r, c, scale, wave]);

  const aCell = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const aFlash = useAnimatedStyle(() => ({ opacity: flash.value }));
  const aWave = useAnimatedStyle(() => ({ opacity: wave.value }));

  const { cs, bw } = p;
  return (
    <Animated.View style={[{ position: 'absolute', left: c * cs, top: r * cs, width: cs, height: cs, backgroundColor: p.bg }, aCell]}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, backgroundColor: p.errBg }, aFlash]} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, backgroundColor: p.sameBg }, aWave]} />
      <Pressable focusable={false} onPressIn={() => select(p.i)} onPress={() => select(p.i)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', ...({ outlineStyle: 'none' } as object) }}>
        {p.v ? (
          <T mono style={{ fontSize: bw * 0.056, lineHeight: bw * 0.056 * 1.15, marginTop: cs * 0.06, color: p.valColor, fontWeight: p.valWeight }}>{p.v}</T>
        ) : p.notes ? (
          <View style={{ position: 'absolute', top: cs * 0.25, right: cs * 0.06, bottom: cs * 0.04, left: cs * 0.08, flexDirection: 'row', flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => {
              const on = (p.notes >> (d - 1)) & 1, isHl = p.hl === d;
              return (
                <View key={d} style={{ width: '33.333%', height: '33.333%', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <T style={{ fontSize: bw * 0.019, lineHeight: bw * 0.019 * 1.1, color: isHl ? p.hlColor : p.noteColor, fontWeight: isHl ? '800' : '400' }}>{d}</T> : null}
                </View>
              );
            })}
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
});

export function Board({ bw }: { bw: number }) {
  const t = useTheme();
  const G = useStore(s => s.G);
  const sel = useStore(s => s.sel);
  const H = useStore(s => s.H);
  const opts = useStore(s => s.opts);
  const flash = useStore(s => s.flash);
  const wonN = useStore(s => s.wonN);

  const cages = G?.cages;
  const geo = useMemo(() => {
    if (!cages) return null;
    const cageOf = cageIndex(cages);
    const sumAt = new Map<number, number>();
    cages.forEach((cg, k) => sumAt.set(Math.min(...cg.cells), k));
    return { cageOf, colors: colorCages(cages, cageOf), sumAt, path: cagePathD(9, 9, cageOf) };
  }, [cages]);
  const values = G?.values;
  const conf = useMemo(() => (G && values ? computeConflicts({ cages: G.cages, values }) : null), [G, values]);

  // La vague ne joue que pour la victoire de la partie affichée (pas au chargement).
  const waveKey = G?.finished && !G.lost ? wonN : 0;

  const inner = bw - 6, cs = inner / 9;
  const c = t.c, netro = t.f.netro;
  const cells: React.ReactNode[] = [];
  const sums: React.ReactNode[] = [];

  if (G && geo && conf) {
    const sv = sel >= 0 ? G.values[sel] : 0;
    const selCage = sel >= 0 ? geo.cageOf[sel] : -1;
    const hs = H && H.sig === G.values.join('') ? H.steps[H.step] : null;
    const hintCells = hs ? new Set(hs.cells) : null;
    const hintFocus = hs && H!.level >= 2 ? new Set(hs.focus) : null;
    for (let i = 0; i < 81; i++) {
      const v = G.values[i];
      const given = !!G.givens[i], hinted = !!G.hinted[i] && !given;
      const isSel = i === sel;
      const peer = sel >= 0 && isPeer(i, sel);
      const incage = !isSel && geo.cageOf[i] === selCage;
      const same = opts.highlightSame && !isSel && sv > 0 && v === sv;
      const conflict = conf.bad.has(i);
      const wrong = v > 0 && !given && v !== G.solution[i];
      const hf = !!hintFocus && hintFocus.has(i);
      const hn = !hf && !!hintCells && hintCells.has(i);
      // même ordre de priorité que le CSS du site
      let bg = opts.colors ? c.cageColors[geo.colors[geo.cageOf[i]]] : c.cellbg;
      if (incage) bg = c.cage;
      if (peer) bg = c.peer;
      if (same) bg = c.same;
      if (wrong) bg = c.errBg;
      if (hn) bg = c.hint;
      if (hf) bg = c.hintStrong;
      if (isSel) bg = c.sel;
      let valColor = given ? c.given : hinted ? '#1f9d6a' : c.user;
      if (conflict || wrong) valColor = c.err;
      if (netro && isSel && !(conflict || wrong)) valColor = c.cellbg;
      const valWeight = given ? '700' : netro ? '400' : '500';
      const noteColor = netro && isSel ? alpha(c.cellbg, 0.7) : c.muted;
      cells.push(
        <Cell key={i} i={i} cs={cs} bw={bw} bg={bg} v={v} notes={v ? 0 : G.notes[i]} hl={opts.highlightSame ? sv : 0}
          valColor={valColor} valWeight={valWeight} noteColor={noteColor} hlColor={c.accent}
          flashKey={flash.cell === i ? flash.n : 0} waveKey={waveKey} errBg={c.errBg} sameBg={c.same} t={t} />
      );
      const kc = geo.sumAt.get(i);
      if (kc != null) {
        const cg = G.cages[kc];
        const bad = conf.badCage.has(kc), done = conf.doneCage.has(kc), noted = !!G.cageNotes?.[kc];
        sums.push(
          <View key={'s' + i} pointerEvents="none" style={{
            position: 'absolute', left: colOf(i) * cs + bw * 0.004, top: rowOf(i) * cs + bw * 0.0035,
            paddingTop: 1, paddingRight: 2, paddingBottom: 1, paddingLeft: 1, borderRadius: 2,
            backgroundColor: bg, flexDirection: 'row', alignItems: 'flex-start'
          }}>
            <T mono style={{
              fontSize: bw * 0.0215, lineHeight: bw * 0.0215 * 1.05,
              fontWeight: netro ? '500' : done ? '600' : '700',
              color: netro && isSel ? c.cellbg : bad ? c.err : done ? c.muted : c.ink
            }}>{cg.sum}</T>
            {noted ? <View style={{ width: bw * 0.009, height: bw * 0.009, marginLeft: 2, borderRadius: 99, backgroundColor: c.accent }} /> : null}
          </View>
        );
      }
    }
  }

  return (
    <View style={[{
      width: bw, height: bw, borderWidth: 3, borderColor: c.line, borderRadius: t.r.board, overflow: 'hidden', backgroundColor: c.cellbg
    }, cardShadow(t)]}>
      <View style={{ width: inner, height: inner }}>
        {cells}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: inner, height: inner }}>
        <Svg width={inner} height={inner} viewBox="0 0 900 900" preserveAspectRatio="none">
          <Path d={LINES.thin} stroke={c.thin} strokeWidth={t.stroke.thin} fill="none" />
          {geo ? <Path d={geo.path} stroke={c.cagec} strokeWidth={t.stroke.cage} fill="none"
            strokeDasharray={t.stroke.cageDash} strokeLinecap={t.stroke.cageRound ? 'round' : 'butt'} /> : null}
          <Path d={LINES.thick} stroke={c.line} strokeWidth={t.stroke.thick} fill="none" />
        </Svg>
        </View>
        {sums}
      </View>
      <Overlays />
    </View>
  );
}

function Spinner() {
  const t = useTheme();
  const rot = useSharedValue(0);
  useEffect(() => { rot.value = withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1); }, [rot]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: rot.value + 'deg' }] }));
  return <Animated.View style={[{ width: 38, height: 38, borderRadius: 19, borderWidth: 4, borderColor: t.c.thin, borderTopColor: t.c.accent }, a]} />;
}

function Overlays() {
  const t = useTheme();
  const generating = useStore(s => s.generating);
  const genText = useStore(s => s.genText);
  const paused = useStore(s => s.paused);
  if (!generating && !paused) return null;
  const box = {
    position: 'absolute' as const, inset: 0, zIndex: 5, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 14,
    backgroundColor: alpha(t.c.cellbg, 0.82), padding: 20,
    ...({ backdropFilter: 'blur(6px)' } as object)
  };
  if (generating) {
    return (
      <View style={box}>
        <Spinner />
        <T style={{ fontWeight: '600', textAlign: 'center' }}>{genText}</T>
        <T muted style={{ fontWeight: '500', fontSize: 13.3, textAlign: 'center' }}>Vérification de l&apos;unicité de la solution</T>
      </View>
    );
  }
  return (
    <View style={box}>
      <T style={{ fontSize: 20.8, fontWeight: '600' }}>Pause</T>
      <Btn onPress={togglePause} style={{ backgroundColor: t.c.accent, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 10 }}>
        <T style={{ color: t.c.accentInk, fontWeight: '600' }}>Reprendre</T>
      </Btn>
    </View>
  );
}
