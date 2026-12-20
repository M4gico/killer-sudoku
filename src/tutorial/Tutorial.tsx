// Affichage du tutoriel : barre d'état, plateau de démonstration (caméra, cadre, cases animées),
// bandeau sous le plateau et carte d'explication avec la navigation.
import { memo, useEffect, useMemo, useRef } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated, { cubicBezier, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Backdrop, Btn, Card, Kick, T } from '@/components/ui';
import { cagePathD, gridLines } from '@/games/killer/game';
import { colOf, rowOf } from '@/games/sudoku/grid';
import { playLevel } from '@/state/nav';
import { closeTuto, toast, useStore } from '@/state/store';
import { fontFace } from '@/theme/fonts';
import { cardShadow, hairline, strokesFor } from '@/theme/tokens';
import { COL, useTheme } from '@/theme/useTheme';
import { TB, TUTO, tPlay, tutoNext, tutoPrev, tutoStart, tutoStop, useTuto, type Chip } from './engine';
import { Rich } from './Rich';

const LINES = gridLines();
const CAGES = cagePathD(9, 9, TB.cageOf);
const SUM_AT = new Map(TB.cages.map((cg, k) => [Math.min(...cg.cells), k]));
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export const tutoNextOrClose = () => tutoNext(closeTuto);

/** Tutoriel en plein écran, par-dessus l'app : la partie en cours n'est jamais touchée. */
export function TutoScreen() {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const short = h < 740;
  const bw = Math.round(Math.min(w - 32, COL - 32, Math.max(220, h * (short ? 0.36 : 0.42))));
  useEffect(() => {
    tutoStart();
    const G = useStore.getState().G;
    if (G && G.daily && !G.finished) toast('Le chrono de la grille du jour continue pendant le tutoriel');
    return tutoStop;
  }, []);
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, zIndex: 30 }}>
      <Backdrop>
        {/* plateau et boutons fixes : seul le texte de la carte défile, s'il est trop long */}
        <View style={{ flex: 1, width: '100%', maxWidth: COL, gap: 12, paddingHorizontal: 16, paddingTop: Math.max(insets.top + 4, short ? 8 : 24), paddingBottom: Math.max(insets.bottom + 8, short ? 8 : 20) }}>
          <View style={{ alignItems: 'center' }}><TutoStatus /><TutoBoard bw={bw} /><TutoStrip bw={bw} /></View>
          <TutoCard short={short} />
        </View>
      </Backdrop>
    </View>
  );
}

function TutoStatus() {
  const t = useTheme();
  const step = useTuto(s => s.step);
  return (
    <View style={{ alignSelf: 'stretch', height: 52, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
      <Kick>Tutoriel · étape {step + 1}/{TUTO.length}</Kick>
      <Btn onPress={closeTuto} accessibilityRole="button" style={[{ height: 44, justifyContent: 'center', backgroundColor: t.c.panel, borderRadius: 999, paddingHorizontal: 16 }, hairline(t)]}>
        <T style={{ fontSize: 14, fontWeight: '600' }}>Quitter</T>
      </Btn>
    </View>
  );
}

/* ---------- case du plateau de démonstration ---------- */
interface TCellProps {
  i: number; cs: number; v: number; given: boolean; dim: boolean; ask: boolean; cause: boolean;
  cross: number; ping: number; pop: number; won: number;
}
const TCell = memo(function TCell(p: TCellProps) {
  const t = useTheme();
  const c = t.c, r = rowOf(p.i), col = colOf(p.i);
  const bg = p.cause ? c.hintStrong : p.ask ? c.hint : p.dim ? c.peer : c.cellbg;
  const fs = p.cs * 0.7;
  const valStyle = { fontSize: fs, lineHeight: fs * 1.16, includeFontPadding: false, color: p.given ? c.given : c.user, ...fontFace(t.f.mono, p.given || p.ask ? '500' : '400') };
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
          ...valStyle, opacity: p.dim ? 0.25 : 1,
          ...(p.pop ? { animationName: { from: { transform: [{ scale: 0 }], opacity: 0 }, to: { transform: [{ scale: 1 }], opacity: 1 } }, animationDuration: 500, animationTimingFunction: cubicBezier(0.3, 1.6, 0.5, 1) }
            : p.cause ? { animationName: { '50%': { transform: [{ scale: 1.3 }] } }, animationDuration: 1000, animationIterationCount: 2, animationTimingFunction: 'ease-in-out' as const } : {})
        }}>
          {p.v}
        </Animated.Text>
      ) : p.ask ? (
        <Animated.Text style={{ ...valStyle, color: c.accent,
          animationName: { '50%': { opacity: 0.25 } }, animationDuration: 1300, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }}>?</Animated.Text>
      ) : null}
      {p.cross && !p.v ? (
        <Animated.View pointerEvents="none" style={{
          position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', paddingTop: p.cs * 0.06,
          animationName: { from: { transform: [{ scale: 0 }], opacity: 0 } }, animationDuration: 350
        }}>
          <T mono style={{ fontSize: p.cs * 0.6, fontWeight: '700', color: c.err }}>{p.cross}</T>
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

function TutoBoard({ bw }: { bw: number }) {
  const t = useTheme();
  const v = useTuto();
  const inner = bw - 6, cs = inner / 9, line = strokesFor(t, inner);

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
          <TCell key={i} i={i} cs={cs} v={v.vals[i]} given={!!TB.start[i]} dim={!!spot && !spot.has(i)}
            ask={ask.has(i) && !v.vals[i]} cause={cause.has(i)} cross={v.cross[i] || 0} ping={v.ping[i]} pop={v.pop[i]} won={v.won} />
        ))}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: inner, height: inner }}>
        <Svg width={inner} height={inner} viewBox="0 0 900 900" preserveAspectRatio="none">
          <Path d={LINES.thin} stroke={t.c.thin} strokeWidth={line.thin} fill="none" />
          <Path d={CAGES} stroke={t.c.cagec} strokeWidth={line.cage} fill="none" strokeDasharray={line.cageDash} strokeLinecap="round" />
          <Path d={LINES.thick} stroke={t.c.line} strokeWidth={line.thick} fill="none" />
          <Path d={hl} stroke={t.c.accent} strokeWidth={4.5} strokeDasharray={[9, 6]} fill="none" />
          <AnimatedRect animatedProps={frameProps} rx={14} fill="none" stroke={t.c.accent} strokeWidth={7} />
        </Svg>
        </View>
        {[...SUM_AT.entries()].map(([i, k]) => {
          const bg = cause.has(i) ? t.c.hintStrong : ask.has(i) && !v.vals[i] ? t.c.hint : spot && !spot.has(i) ? t.c.peer : t.c.cellbg;
          return (
            <View key={'s' + i} pointerEvents="none" style={{
              position: 'absolute', left: colOf(i) * cs + (colOf(i) % 3 ? 1 : 2), top: rowOf(i) * cs + (rowOf(i) % 3 ? 1 : 2),
              paddingRight: 2, paddingLeft: 1, backgroundColor: bg
            }}>
              <T mono style={{ fontSize: cs * 0.27, lineHeight: cs * 0.29, fontWeight: '600', opacity: spot && !spot.has(i) ? 0.25 : 1 }}>{TB.cages[k].sum}</T>
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

/** Les neuf chiffres tiennent toujours sur une ligne, quelle que soit la largeur du plateau. */
function Chips({ chips, bw }: { chips: Chip[]; bw: number }) {
  const t = useTheme();
  const size = Math.min(34, Math.floor((bw - 24 - 8 * 5) / 9));
  return (
    <View style={{ flexDirection: 'row', gap: 5, justifyContent: 'center' }}>
      {chips.map((st, k) => (
        <Animated.View key={k} style={{
          width: size, height: size, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
          backgroundColor: st === 'miss' ? t.c.accent : t.c.btn, opacity: st === 'on' ? 0.45 : 1,
          transitionProperty: ['backgroundColor', 'opacity'], transitionDuration: 200,
          ...(st === 'miss' ? { animationName: { '50%': { transform: [{ scale: 1.3 }] } }, animationDuration: 800, animationIterationCount: 2, animationTimingFunction: 'ease-in-out' } : {})
        }}>
          <T style={{ fontSize: Math.min(18.4, size * 0.6), fontWeight: '600', color: st === 'miss' ? t.c.accentInk : t.c.muted, textDecorationLine: st === 'on' ? 'line-through' : 'none' }}>{k + 1}</T>
        </Animated.View>
      ))}
    </View>
  );
}

function TutoStrip({ bw }: { bw: number }) {
  const t = useTheme();
  const strip = useTuto(s => s.strip);
  const chips = useTuto(s => s.chips);
  const empty = !strip;
  return (
    <View style={[{
      width: bw, minHeight: 52, marginTop: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: t.r.card,
      backgroundColor: t.c.panel, alignItems: 'center', justifyContent: 'center', opacity: empty ? 0 : 1
    }, cardShadow(t)]}>
      <Animated.View key={typeof strip === 'string' ? strip : 'chips'} style={{ animationName: { from: { opacity: 0, transform: [{ translateY: 4 }] } }, animationDuration: 350 }}>
        {chips ? <Chips chips={chips} bw={bw} /> : typeof strip === 'string' ? <Rich html={strip} size={18.4} strip /> : null}
      </Animated.View>
    </View>
  );
}

/** short : écran peu haut, on ne garde que le paragraphe en cours. */
function TutoCard({ short }: { short: boolean }) {
  const t = useTheme();
  const text = useRef<ScrollViewInstance>(null), curY = useRef(0);
  /** Montre le début du paragraphe en cours ; ceux d'avant restent au-dessus. */
  const showCurrent = () => text.current?.scrollTo({ y: curY.current, animated: false });
  const step = useTuto(s => s.step);
  const beat = useTuto(s => s.beat);
  const st = TUTO[step];
  const last = step === TUTO.length - 1 && beat === st.beats.length - 1;
  const navBtn = { borderRadius: t.r.btn, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: t.c.btn, alignItems: 'center' as const };
  return (
    <Card style={{ borderWidth: 2, borderColor: t.c.accent, flexShrink: 1 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T muted style={{ fontSize: 11.8, textTransform: 'uppercase', letterSpacing: 0.95, fontWeight: '700' }}>{st.beats.length > 1 ? `Partie ${beat + 1}/${st.beats.length}` : ''}</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {TUTO.map((_, k) => <View key={k} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k === step ? t.c.accent : t.c.thin }} />)}
        </View>
      </View>
      <T mono style={{ fontSize: 18.4, fontWeight: '700', marginTop: 8, marginBottom: 6 }}>{st.title}</T>
      <ScrollView key={step} ref={text} bounces={false} style={{ flexGrow: 0, flexShrink: 1 }} onContentSizeChange={showCurrent}>
        {/* les paragraphes des temps précédents restent, en gris */}
        {st.beats.slice(0, beat + 1).map((b, k) => short && k < beat ? null : (
          <Animated.View key={step + '-' + k} onLayout={k === beat ? e => { curY.current = e.nativeEvent.layout.y; showCurrent(); } : undefined} style={{ animationName: { from: { opacity: 0, transform: [{ translateY: 4 }] } }, animationDuration: 350 }}>
            <Rich html={b.text} size={14.4} old={k < beat} />
          </Animated.View>
        ))}
        {st.beats[beat].playButton ? (
          <Btn onPress={() => { closeTuto(); playLevel('easy'); }}
            style={{ marginTop: 10, marginBottom: 2, borderRadius: t.r.btn, paddingVertical: 11, paddingHorizontal: 20, backgroundColor: t.c.accent, alignItems: 'center' }}>
            <T style={{ fontWeight: '600', color: t.c.accentInk }}>Lancer une partie Easy</T>
          </Btn>
        ) : null}
      </ScrollView>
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
