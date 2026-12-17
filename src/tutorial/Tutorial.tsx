// Affichage du tutoriel : barre d'état, plateau de démonstration (caméra, cadre, cases animées),
// bandeau sous le plateau et carte d'explication avec la navigation.
import { memo, useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { cubicBezier, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { Btn, Card, T } from '@/components/ui';
import { cagePathD, gridLines } from '@/games/killer/game';
import { colOf, rowOf } from '@/games/sudoku/grid';
import { closeTuto, newGame } from '@/state/store';
import { cardShadow } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { TB, TUTO, tPlay, tutoNext, tutoPrev, tutoStart, tutoStop, useTuto, type Chip } from './engine';
import { Rich } from './Rich';

const LINES = gridLines();
const CAGES = cagePathD(9, 9, TB.cageOf);
const SUM_AT = new Map(TB.cages.map((cg, k) => [Math.min(...cg.cells), k]));
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export const tutoNextOrClose = () => tutoNext(closeTuto);
export { tutoPrev };

/** Démarre le tutoriel à l'ouverture, l'arrête à la fermeture. */
export function useTutoLifecycle(open: boolean) {
  useEffect(() => {
    if (!open) return;
    tutoStart();
    return tutoStop;
  }, [open]);
}

export function TutoStatus({ bw }: { bw: number }) {
  const t = useTheme();
  const step = useTuto(s => s.step);
  return (
    <View style={{ width: bw, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
      <T muted style={{ fontSize: 14.4 }}>Tutoriel · étape {step + 1}/{TUTO.length}</T>
      <Btn onPress={closeTuto} style={[{ backgroundColor: t.c.panel, borderRadius: t.f.netro ? 14 : 8, paddingVertical: 6, paddingHorizontal: 10 }, cardShadow(t)]}>
        <T style={{ fontSize: 12.8, fontWeight: '600' }}>Quitter le tutoriel ×</T>
      </Btn>
    </View>
  );
}

/* ---------- case du plateau de démonstration ---------- */
interface TCellProps {
  i: number; cs: number; bw: number; v: number; given: boolean; dim: boolean; ask: boolean; cause: boolean;
  cross: number; ping: number; pop: number; won: number;
}
const TCell = memo(function TCell(p: TCellProps) {
  const t = useTheme();
  const c = t.c, r = rowOf(p.i), col = colOf(p.i);
  const bg = p.cause ? c.hintStrong : p.ask ? c.hint : p.dim ? c.peer : c.cellbg;
  const fs = p.bw * 0.056;
  const valStyle = { fontSize: fs, lineHeight: fs * 1.15, marginTop: p.cs * 0.06, color: p.given ? c.given : c.user, fontWeight: p.given ? '700' as const : t.f.netro ? '400' as const : '500' as const };
  return (
    <Animated.View style={{
      position: 'absolute', left: col * p.cs, top: r * p.cs, width: p.cs, height: p.cs, backgroundColor: bg,
      alignItems: 'center', justifyContent: 'center',
      transitionProperty: 'backgroundColor', transitionDuration: 350,
      ...(p.won ? {
        animationName: { '0%': { transform: [{ scale: 1 }] }, '40%': { transform: [{ scale: 0.82 }] }, '100%': { transform: [{ scale: 1 }] } },
        animationDuration: 900, animationDelay: (r + col) * 28, animationTimingFunction: 'ease', animationFillMode: 'both'
      } : {})
    }}>
      {p.ping ? <Animated.View key={'p' + p.ping} pointerEvents="none" style={{
        position: 'absolute', inset: 0, backgroundColor: c.hintStrong,
        animationName: { '0%': { opacity: 1 }, '40%': { opacity: 1 }, '100%': { opacity: 0 } }, animationDuration: 550, animationFillMode: 'forwards'
      }} /> : null}
      {p.pop ? <Animated.View key={'o' + p.pop} pointerEvents="none" style={{
        position: 'absolute', inset: 0, backgroundColor: c.okBg,
        animationName: { '0%': { opacity: 1 }, '45%': { opacity: 1 }, '100%': { opacity: 0 } }, animationDuration: 1100, animationFillMode: 'forwards'
      }} /> : null}
      {p.won ? <Animated.View pointerEvents="none" style={{
        position: 'absolute', inset: 0, backgroundColor: c.same, opacity: 0,
        animationName: { '0%': { opacity: 0 }, '40%': { opacity: 1 }, '100%': { opacity: 0 } }, animationDuration: 900, animationDelay: (r + col) * 28
      }} /> : null}
      {p.v ? (
        <Animated.Text key={'v' + p.pop + (p.cause ? 'c' : '')} style={{
          ...valStyle, fontFamily: t.f.mono, opacity: p.dim ? 0.25 : 1,
          ...(p.pop ? { animationName: { from: { transform: [{ scale: 0 }], opacity: 0 }, to: { transform: [{ scale: 1 }], opacity: 1 } }, animationDuration: 500, animationTimingFunction: cubicBezier(0.3, 1.6, 0.5, 1) }
            : p.cause ? { animationName: { '50%': { transform: [{ scale: 1.3 }] } }, animationDuration: 1000, animationIterationCount: 2, animationTimingFunction: 'ease-in-out' as const } : {})
        }}>
          {p.v}
        </Animated.Text>
      ) : p.ask ? (
        <Animated.Text style={{ ...valStyle, fontFamily: t.f.mono, color: c.accent, fontWeight: '700',
          animationName: { '50%': { opacity: 0.25 } }, animationDuration: 1300, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }}>?</Animated.Text>
      ) : null}
      {p.cross && !p.v ? (
        <Animated.View pointerEvents="none" style={{
          position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', paddingTop: p.cs * 0.06,
          animationName: { from: { transform: [{ scale: 0 }], opacity: 0 } }, animationDuration: 350
        }}>
          <T mono style={{ fontSize: p.bw * 0.05, fontWeight: '700', color: c.err }}>{p.cross}</T>
          <View style={{ position: 'absolute', width: '58%', borderTopWidth: 3, borderTopColor: c.err, transform: [{ rotate: '-40deg' }] }} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
});

/** Rectangle englobant de cases : [r0, r1, c0, c1] (bornes de fin exclues). */
function bbox(cells: number[]) {
  let r0 = 9, r1 = 0, c0 = 9, c1 = 0;
  cells.forEach(i => { r0 = Math.min(r0, rowOf(i)); r1 = Math.max(r1, rowOf(i) + 1); c0 = Math.min(c0, colOf(i)); c1 = Math.max(c1, colOf(i) + 1); });
  return { r0, r1, c0, c1 };
}

export function TutoBoard({ bw }: { bw: number }) {
  const t = useTheme();
  const v = useTuto();
  const inner = bw - 6, cs = inner / 9;

  // Caméra : zoome sur le rectangle englobant des cases (aucun zoom sans cases).
  let s = 1, tx = 0, ty = 0;
  if (v.cam.cells) {
    const b = bbox(v.cam.cells);
    s = Math.max(1, Math.min(v.cam.maxZ || 2.6, 9 / (Math.max(b.c1 - b.c0, b.r1 - b.r0) + 1.2)));
    const clamp = (x: number) => Math.min(0, Math.max(1 - s, x));
    tx = clamp(0.5 - s * (b.c0 + b.c1) / 18); ty = clamp(0.5 - s * (b.r0 + b.r1) / 18);
  }

  // Cadre autour d'une ligne / colonne / bloc
  const f = v.frame ? bbox(v.frame) : null;
  const fx = useSharedValue(0), fy = useSharedValue(0), fw = useSharedValue(0), fh = useSharedValue(0), fo = useSharedValue(0);
  useEffect(() => {
    const ease = { duration: 450 };
    if (f) {
      const first = fo.value === 0;
      const g = { x: f.c0 * 100 + 5, y: f.r0 * 100 + 5, w: (f.c1 - f.c0) * 100 - 10, h: (f.r1 - f.r0) * 100 - 10 };
      fx.value = first ? g.x : withTiming(g.x, ease); fy.value = first ? g.y : withTiming(g.y, ease);
      fw.value = first ? g.w : withTiming(g.w, ease); fh.value = first ? g.h : withTiming(g.h, ease);
      fo.value = withTiming(0.9, { duration: 300 });
    } else fo.value = withTiming(0, { duration: 300 });
  }, [f?.r0, f?.r1, f?.c0, f?.c1]);  // eslint-disable-line react-hooks/exhaustive-deps
  const frameProps = useAnimatedProps(() => ({ x: fx.value, y: fy.value, width: fw.value, height: fh.value, opacity: fo.value }));

  const hl = useMemo(() => { const idOf = new Int16Array(81).fill(-1); v.cageHl.forEach(i => (idOf[i] = 0)); return cagePathD(9, 9, idOf); }, [v.cageHl]);
  const spot = v.spot ? new Set(v.spot) : null, ask = new Set(v.ask), cause = new Set(v.cause);

  return (
    <View style={[{ width: bw, height: bw, borderWidth: 3, borderColor: t.c.line, borderRadius: t.r.board, overflow: 'hidden', backgroundColor: t.c.cellbg }, cardShadow(t)]}>
      <Animated.View style={{
        width: inner, height: inner, transformOrigin: 'top left',
        transform: [{ translateX: tx * inner }, { translateY: ty * inner }, { scale: s }],
        transitionProperty: 'transform', transitionDuration: v.cam.dur * 1000, transitionTimingFunction: cubicBezier(0.45, 0, 0.2, 1)
      }}>
        {Array.from({ length: 81 }, (_, i) => (
          <TCell key={i} i={i} cs={cs} bw={bw} v={v.vals[i]} given={!!TB.start[i]} dim={!!spot && !spot.has(i)}
            ask={ask.has(i) && !v.vals[i]} cause={cause.has(i)} cross={v.cross[i] || 0} ping={v.ping[i]} pop={v.pop[i]} won={v.won} />
        ))}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: inner, height: inner }}>
        <Svg width={inner} height={inner} viewBox="0 0 900 900" preserveAspectRatio="none">
          <Path d={LINES.thin} stroke={t.c.thin} strokeWidth={t.stroke.thin} fill="none" />
          <Path d={CAGES} stroke={t.c.cagec} strokeWidth={t.stroke.cage} fill="none" strokeDasharray={t.stroke.cageDash} strokeLinecap={t.stroke.cageRound ? 'round' : 'butt'} />
          <Path d={LINES.thick} stroke={t.c.line} strokeWidth={t.stroke.thick} fill="none" />
          <Path d={hl} stroke={t.c.accent} strokeWidth={4.5} strokeDasharray={[9, 6]} fill="none" />
          <AnimatedRect animatedProps={frameProps} rx={14} fill="none" stroke={t.c.accent} strokeWidth={7} />
        </Svg>
        </View>
        {[...SUM_AT.entries()].map(([i, k]) => {
          const bg = cause.has(i) ? t.c.hintStrong : ask.has(i) && !v.vals[i] ? t.c.hint : spot && !spot.has(i) ? t.c.peer : t.c.cellbg;
          return (
            <View key={'s' + i} pointerEvents="none" style={{
              position: 'absolute', left: colOf(i) * cs + bw * 0.004, top: rowOf(i) * cs + bw * 0.0035,
              paddingTop: 1, paddingRight: 2, paddingBottom: 1, paddingLeft: 1, borderRadius: 2, backgroundColor: bg
            }}>
              <T mono style={{ fontSize: bw * 0.0215, lineHeight: bw * 0.0215 * 1.05, fontWeight: t.f.netro ? '500' : '700', opacity: spot && !spot.has(i) ? 0.25 : 1 }}>{TB.cages[k].sum}</T>
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

function Chips({ chips }: { chips: Chip[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
      {chips.map((st, k) => (
        <Animated.View key={k} style={{
          width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
          backgroundColor: st === 'miss' ? t.c.accent : t.c.btn, opacity: st === 'on' ? 0.45 : 1,
          transitionProperty: ['backgroundColor', 'opacity'], transitionDuration: 200,
          ...(st === 'miss' ? { animationName: { '50%': { transform: [{ scale: 1.3 }] } }, animationDuration: 800, animationIterationCount: 2, animationTimingFunction: 'ease-in-out' } : {})
        }}>
          <T style={{ fontSize: 18.4, fontWeight: '600', color: st === 'miss' ? t.c.accentInk : t.c.muted, textDecorationLine: st === 'on' ? 'line-through' : 'none' }}>{k + 1}</T>
        </Animated.View>
      ))}
    </View>
  );
}

export function TutoStrip({ bw }: { bw: number }) {
  const t = useTheme();
  const strip = useTuto(s => s.strip);
  const chips = useTuto(s => s.chips);
  const empty = !strip;
  return (
    <View style={[{
      width: bw, minHeight: 52, marginTop: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: t.f.netro ? 22 : 12,
      backgroundColor: t.c.panel, alignItems: 'center', justifyContent: 'center', opacity: empty ? 0 : 1
    }, cardShadow(t)]}>
      <Animated.View key={typeof strip === 'string' ? strip : 'chips'} style={{ animationName: { from: { opacity: 0, transform: [{ translateY: 4 }] } }, animationDuration: 350 }}>
        {chips ? <Chips chips={chips} /> : typeof strip === 'string' ? <Rich html={strip} size={18.4} strip /> : null}
      </Animated.View>
    </View>
  );
}

export function TutoCard() {
  const t = useTheme();
  const step = useTuto(s => s.step);
  const beat = useTuto(s => s.beat);
  const st = TUTO[step];
  const last = step === TUTO.length - 1 && beat === st.beats.length - 1;
  const navBtn = { borderRadius: t.f.netro ? 14 : 10, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: t.c.btn, alignItems: 'center' as const };
  return (
    <Card style={{ borderWidth: 2, borderColor: t.c.accent }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T muted style={{ fontSize: 11.8, textTransform: 'uppercase', letterSpacing: 0.95, fontWeight: '700' }}>{st.beats.length > 1 ? `Partie ${beat + 1}/${st.beats.length}` : ''}</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {TUTO.map((_, k) => <View key={k} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k === step ? t.c.accent : t.c.thin }} />)}
        </View>
      </View>
      <T mono style={{ fontSize: 18.4, fontWeight: '700', marginTop: 8, marginBottom: 6 }}>{st.title}</T>
      <View>
        {/* les paragraphes des temps précédents restent, en gris */}
        {st.beats.slice(0, beat + 1).map((b, k) => (
          <Animated.View key={step + '-' + k} style={{ animationName: { from: { opacity: 0, transform: [{ translateY: 4 }] } }, animationDuration: 350 }}>
            <Rich html={b.text} size={14.4} old={k < beat} />
          </Animated.View>
        ))}
        {st.beats[beat].playButton ? (
          <Btn onPress={() => { closeTuto(); newGame('easy'); }}
            style={{ marginTop: 10, marginBottom: 2, borderRadius: t.f.netro ? 14 : 10, paddingVertical: 11, paddingHorizontal: 20, backgroundColor: t.c.accent, alignItems: 'center' }}>
            <T style={{ fontWeight: '600', color: t.c.accentInk }}>Lancer une partie Easy</T>
          </Btn>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn onPress={tutoPrev} disabled={step === 0 && beat === 0} hoverStyle={{ backgroundColor: t.c.btnH }} style={[navBtn, { opacity: step === 0 && beat === 0 ? 0.35 : 1 }]}>
          <T style={{ fontWeight: '600', fontSize: 13.8 }}>← Retour</T>
        </Btn>
        <Btn onPress={tPlay} hoverStyle={{ backgroundColor: t.c.btnH }} style={navBtn}>
          <T style={{ fontWeight: '600', fontSize: 13.8 }}>Revoir</T>
        </Btn>
        <Btn onPress={tutoNextOrClose} style={[navBtn, { flex: 1, backgroundColor: t.c.accent }]}>
          <T style={{ fontWeight: '600', fontSize: 13.8, color: t.c.accentInk }}>{last ? 'Terminer' : 'Suivant →'}</T>
        </Btn>
      </View>
    </Card>
  );
}
