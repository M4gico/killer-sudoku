// Plateau de killer sudoku : cases, lignes et pointillés de cages (SVG), sommes, notes, surbrillances,
// animations de sélection, de saisie et de victoire, écran « Génération… ».
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import Animated, {
  cubicBezier, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';

import { cagePathD, cageIndex, colorCages, computeConflicts, gridLines, isPeer } from '@/games/killer/game';
import { colOf, rowOf } from '@/games/sudoku/grid';
import { select, useStore } from '@/state/store';
import { SEL_CURVES, selectionLook, type SelCurve, type Weight } from '@/theme/selection';
import { alpha, strokesFor } from '@/theme/tokens';
import { useSelStyle, useTheme } from '@/theme/useTheme';
import { T } from '../ui';
import { completion, type Pulse } from './completion';

const LINES = gridLines();

/** Bords de cage de la seule case i : redessinés en clair par-dessus la sélection. */
function cellEdges(i: number, cageOf: Int16Array, o = 8): string {
  const r = rowOf(i), c = colOf(i), x0 = c * 100, y0 = r * 100, x1 = x0 + 100, y1 = y0 + 100, k = cageOf[i];
  const T = r > 0 && cageOf[i - 9] === k, B = r < 8 && cageOf[i + 9] === k, L = c > 0 && cageOf[i - 1] === k, R = c < 8 && cageOf[i + 1] === k;
  const xa = L ? x0 : x0 + o, xb = R ? x1 : x1 - o, ya = T ? y0 : y0 + o, yb = B ? y1 : y1 - o;
  return (T ? '' : `M${xa} ${y0 + o}H${xb}`) + (B ? '' : `M${xa} ${y1 - o}H${xb}`) + (L ? '' : `M${x0 + o} ${ya}V${yb}`) + (R ? '' : `M${x1 - o} ${ya}V${yb}`);
}

interface Fade { ms: number; curve: SelCurve }
const easing = <L, B>(linear: L, bezier: (...p: [number, number, number, number]) => B) =>
  Object.fromEntries(SEL_CURVES.map(c => [c.key, c.key === 'linear' ? linear : bezier(...c.pts)])) as Record<SelCurve, L | B>;
const CSS_EASE = easing('linear' as const, cubicBezier), JS_EASE = easing(Easing.linear, Easing.bezier);
const bgFade = (f: Fade) => ({ transitionProperty: 'backgroundColor' as const, transitionDuration: f.ms, transitionTimingFunction: CSS_EASE[f.curve] });

/**
 * Calque de la sélection, posé sur la case normale. Son opacité part toujours de sa valeur du moment : un changement
 * de case rapide ne provoque ni saut ni clignotement. `ink` : calque des chiffres ; il bascule vite, au milieu du
 * fondu, car à cet instant le fond et le chiffre ont presque la même teinte.
 */
function SelLayer({ on, to = 1, ink = false, ms, curve, style, children }: Fade & {
  on: boolean; to?: number; ink?: boolean; style: ViewStyle; children?: ReactNode;
}) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(on ? 1 : 0, { duration: ms, easing: JS_EASE[curve] }); }, [on, ms, curve, p]);
  const a = useAnimatedStyle(() => ({ opacity: ink ? Math.min(1, Math.max(0, (p.value - 0.35) / 0.3)) : p.value * to }));
  return <Animated.View aria-hidden pointerEvents="none" style={[style, ms ? a : { opacity: on ? to : 0 }]}>{children}</Animated.View>;
}
/** Nombre de cases qui gardent leur calque : celle choisie, et les précédentes le temps de s'effacer. */
const LAYERS = 6;

interface CellProps {
  i: number; cs: number; bg: string; v: number; notes: number; hl: number;
  valColor: string; valWeight: Weight; digit: number; noteColor: string; hlColor: string;
  effectKey: number; pulse?: Pulse; won: boolean; ms: number; curve: SelCurve;
  selected: boolean;
  /** calque de sélection (null : jamais choisie récemment) : fond, opacité et couleurs du contenu posé dessus */
  selFill: string | null; selOpacity?: number; selVal?: string; selNote?: string;
}

const ripple = { from: { opacity: 0 }, '30%': { opacity: 0.18 }, to: { opacity: 0 } };
const bloom = {
  from: { opacity: 0, transform: [{ scale: 0.35 }] },
  '38%': { opacity: 0.24, transform: [{ scale: 1 }] },
  to: { opacity: 0, transform: [{ scale: 1 }] }
};

const Cell = memo(function Cell(p: CellProps) {
  const { c: colors } = useTheme();
  const r = rowOf(p.i), c = colOf(p.i);
  const { cs, pulse } = p;
  const winDelay = (r + c) * 28;
  const content = (valColor: string, noteColor: string) => p.v ? (
    <T digits style={{ fontSize: cs * p.digit, lineHeight: cs * p.digit * 1.16, includeFontPadding: false, color: valColor, fontWeight: p.valWeight }}>{p.v}</T>
  ) : p.notes ? (
    <View style={{ position: 'absolute', top: cs * 0.31, right: cs * 0.09, bottom: cs * 0.06, left: cs * 0.09, flexDirection: 'row', flexWrap: 'wrap' }}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => {
        const on = (p.notes >> (d - 1)) & 1, isHl = p.hl === d;
        return (
          <View key={d} style={{ width: '33.333%', height: '33.333%', alignItems: 'center', justifyContent: 'center' }}>
            {on ? <T mono style={{ fontSize: cs * 0.25, lineHeight: cs * 0.27, color: isHl ? p.hlColor : noteColor, fontWeight: isHl ? '700' : '400' }}>{d}</T> : null}
          </View>
        );
      })}
    </View>
  ) : null;
  return (
    <Animated.View style={{
      position: 'absolute', left: c * cs, top: r * cs, width: cs, height: cs, backgroundColor: p.bg, ...bgFade(p),
      ...(p.won ? {
        animationName: { from: { transform: [{ scale: 1 }] }, '40%': { transform: [{ scale: 0.82 }] }, to: { transform: [{ scale: 1 }] } },
        animationDuration: 900, animationDelay: winDelay, animationTimingFunction: 'ease-in-out' as const
      } : {})
    }}>
      {p.selFill ? <SelLayer on={p.selected} to={p.selOpacity} ms={p.ms} curve={p.curve} style={{ position: 'absolute', inset: 0, backgroundColor: p.selFill }} /> : null}
      {p.won ? <Animated.View pointerEvents="none" style={{
        position: 'absolute', inset: 0, backgroundColor: colors.same, opacity: 0,
        animationName: { from: { opacity: 0 }, '40%': { opacity: 1 }, to: { opacity: 0 } },
        animationDuration: 900, animationDelay: winDelay
      }} /> : pulse ? <Animated.View key={p.effectKey} pointerEvents="none" style={{
        position: 'absolute', inset: 0, opacity: 0,
        backgroundColor: p.selected ? colors.cellbg : colors.primary,
        animationName: pulse.block ? bloom : ripple, animationDelay: pulse.delay,
        animationDuration: pulse.block ? 440 : 320, animationTimingFunction: 'ease-out'
      }} /> : p.effectKey ? <Animated.View key={p.effectKey} pointerEvents="none" style={{
        position: 'absolute', inset: 0, backgroundColor: colors.errBg, opacity: 0,
        animationName: { from: { opacity: 1 }, '60%': { opacity: 1 }, to: { opacity: 0 } }, animationDuration: 1600
      }} /> : null}
      <Pressable focusable={false} onPressIn={() => select(p.i)} onPress={() => select(p.i)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', ...({ outlineStyle: 'none' } as object) }}>
        {content(p.valColor, p.noteColor)}
      </Pressable>
      {/* même contenu dans les couleurs de la sélection, pour rester lisible pendant un fondu lent */}
      {p.selFill ? <SelLayer on={p.selected} ink ms={p.ms} curve={p.curve} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        {content(p.selVal!, p.selNote!)}
      </SelLayer> : null}
    </Animated.View>
  );
});

/** Les étiquettes restent au-dessus du SVG. Seules celles dont le fond ou l'état change sont redessinées.
 *  flat, ink : couleurs de l'étiquette dans la sélection, en deux calques comme la case. */
const CageSum = memo(function CageSum({ i, cs, bg, sum, color, noted, selected, flat, ink, ms, curve }: {
  i: number; cs: number; bg: string; sum: number; color: string; noted: boolean; selected: boolean; flat: string | null; ink: string | null;
  ms: number; curve: SelCurve;
}) {
  const { c } = useTheme();
  const col = colOf(i), row = rowOf(i);
  const box = {
    position: 'absolute' as const, left: col * cs + (col % 3 ? 1 : 2), top: row * cs + (row % 3 ? 1 : 2),
    paddingRight: 2, paddingLeft: 1, flexDirection: 'row' as const, alignItems: 'flex-start' as const
  };
  // Le cache derrière la somme coupe les pointillés ; il s'arrête au bas des chiffres pour ne pas rogner celui de la case.
  const mask = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: cs * 0.05 };
  const label = (col: string) => (
    <>
      <T mono style={{ fontSize: cs * 0.27, lineHeight: cs * 0.29, fontWeight: '600', color: col }}>{sum}</T>
      {noted ? <View style={{ width: 4, height: 4, marginLeft: 2, marginTop: 1, borderRadius: 99, backgroundColor: c.accent }} /> : null}
    </>
  );
  return (
    <>
      <View pointerEvents="none" style={box}>
        <Animated.View style={{ ...mask, backgroundColor: bg, ...bgFade({ ms, curve }) }} />{label(color)}
      </View>
      {flat ? <SelLayer on={selected} ms={ms} curve={curve} style={box}><View style={{ ...mask, backgroundColor: flat }} />{label(color)}</SelLayer> : null}
      {flat && ink ? <SelLayer on={selected} ink ms={ms} curve={curve} style={box}>{label(ink)}</SelLayer> : null}
    </>
  );
});

export function Board({ bw }: { bw: number }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const st = useSelStyle();
  const ms = reduced || !st.fade ? 0 : st.ms, curve = st.curve;
  // Ne pas reconstruire le plateau à chaque seconde du chrono.
  const G = useStore(useShallow(({ G: g }) => g && ({
    values: g.values, solution: g.solution, cages: g.cages, givens: g.givens, hinted: g.hinted,
    notes: g.notes, cageNotes: g.cageNotes, finished: g.finished, lost: g.lost
  })));
  const sel = useStore(s => s.sel);
  // cases quittées : leur fond s'efface pendant que l'autre apparaît
  const [recent, setRecent] = useState<number[]>([]);
  if (sel >= 0 && recent[recent.length - 1] !== sel) setRecent([...recent.filter(i => i !== sel), sel].slice(-LAYERS));
  const H = useStore(s => s.H);
  const opts = useStore(s => s.opts);
  const entry = useStore(s => s.entry);
  const [initialEntry] = useState(entry);

  const cages = G?.cages;
  const geo = useMemo(() => {
    if (!cages) return null;
    const cageOf = cageIndex(cages);
    const sumAt = new Map<number, number>();
    cages.forEach((cg, k) => sumAt.set(Math.min(...cg.cells), k));
    return { cageOf, colors: colorCages(cages, cageOf), sumAt, path: cagePathD(9, 9, cageOf) };
  }, [cages]);
  const values = G?.values, solution = G?.solution;
  const conf = useMemo(() => cages && values && computeConflicts({ cages, values }), [cages, values]);
  // Une reprise, une annulation ou une sélection ne rejoue jamais la dernière animation.
  const cell = reduced || entry === initialEntry ? -1 : entry.cell;
  const won = cell >= 0 && !!G?.finished && !G.lost;
  const pulses = useMemo(() => {
    if (cell < 0 || won || !geo || !cages || !values || !solution || values[cell] !== solution[cell]) return;
    return completion(values, solution, cell, cages[geo.cageOf[cell]].cells);
  }, [cell, won, geo, cages, values, solution]);

  const inner = bw - 6, cs = inner / 9;
  const line = strokesFor(t, inner);
  const c = t.c;
  const cells: React.ReactNode[] = [];
  const sums: React.ReactNode[] = [];
  const edges: React.ReactNode[] = [];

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
      const incage = geo.cageOf[i] === selCage;
      const same = opts.highlightSame && !isSel && sv > 0 && v === sv;
      const conflict = conf.bad.has(i);
      const wrong = v > 0 && !given && v !== G.solution[i];
      const hf = !!hintFocus && hintFocus.has(i);
      const hn = !hf && !!hintCells && hintCells.has(i);
      // du plus discret au plus fort
      let bg = opts.colors ? c.cageColors[geo.colors[geo.cageOf[i]]] : c.cellbg;
      if (peer) bg = c.peer;
      if (incage) bg = c.cage;
      if (same) bg = c.same;
      if (wrong) bg = c.errBg;
      if (hn) bg = c.hint;
      if (hf) bg = c.hintStrong;
      let valColor = given ? c.given : hinted ? '#1f9d6a' : c.user;
      if (conflict || wrong) valColor = c.err;
      const valWeight = String(given ? st.given : st.user) as Weight;
      const look = recent.includes(i) ? selectionLook(c, st, bg, conflict || wrong) : null;
      const pulse = pulses?.get(i);
      cells.push(
        <Cell key={i} i={i} cs={cs} bg={bg} v={v} notes={v ? 0 : G.notes[i]} hl={opts.highlightSame && !v && G.notes[i] ? sv : 0}
          valColor={valColor} valWeight={valWeight} digit={st.digit / 100} noteColor={c.user} hlColor={c.accent}
          effectKey={pulse || (wrong && cell === i) ? entry.n : 0} pulse={pulse} won={won} ms={ms} curve={curve}
          selected={isSel} selFill={look?.fill ?? null} selOpacity={look?.opacity}
          selVal={look ? conflict || wrong ? look.err : look.ink ?? valColor : undefined}
          selNote={look ? look.ink ? alpha(look.ink, 0.8) : c.ink : undefined} />
      );
      const kc = geo.sumAt.get(i);
      if (kc != null) {
        const bad = conf.badCage.has(kc), noted = !!G.cageNotes?.[kc], sum = G.cages[kc].sum;
        const color = bad ? c.err : conf.doneCage.has(kc) ? c.muted : c.ink;
        sums.push(<CageSum key={i} i={i} cs={cs} bg={bg} sum={sum} color={color} noted={noted} selected={isSel} flat={look?.flat ?? null} ink={look?.ink ?? null} ms={ms} curve={curve} />);
      }
      // pointillés redessinés en clair
      if (look?.ink) edges.push(
        <SelLayer key={i} on={isSel} ink ms={ms} curve={curve} style={{ position: 'absolute', left: colOf(i) * cs, top: rowOf(i) * cs, width: cs, height: cs }}>
          <Svg width={cs} height={cs} viewBox={`${colOf(i) * 100} ${rowOf(i) * 100} 100 100`}>
            <Path d={cellEdges(i, geo.cageOf)} stroke={look.ink} strokeWidth={line.cage} fill="none" strokeDasharray={line.cageDash} strokeLinecap="round" />
          </Svg>
        </SelLayer>
      );
    }
  }

  return (
    <View style={[{
      width: bw, height: bw, borderWidth: 3,
      borderColor: c.line, borderRadius: t.r.board, overflow: 'hidden', backgroundColor: c.cellbg
    }]}>
      <View style={{ width: inner, height: inner }}>
        {cells}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: inner, height: inner }}>
        <Svg width={inner} height={inner} viewBox="0 0 900 900" preserveAspectRatio="none">
          <Path d={LINES.thin} stroke={c.thin} strokeWidth={line.thin} fill="none" />
          {geo ? <Path d={geo.path} stroke={c.cagec} strokeWidth={line.cage} fill="none"
            strokeDasharray={line.cageDash} strokeLinecap="round" /> : null}
          <Path d={LINES.thick} stroke={c.line} strokeWidth={line.thick} fill="none" />
        </Svg>
        {edges}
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
  if (!generating) return null;
  const box = {
    position: 'absolute' as const, inset: 0, zIndex: 5, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 14,
    backgroundColor: alpha(t.c.cellbg, 0.82), padding: 20,
    ...({ backdropFilter: 'blur(6px)' } as object)
  };
  return (
    <View style={box}>
      <Spinner />
      <T style={{ fontWeight: '600', textAlign: 'center' }}>{genText}</T>
      <T muted style={{ fontWeight: '500', fontSize: 13.3, textAlign: 'center' }}>Vérification de l&apos;unicité de la solution</T>
    </View>
  );
}
