// En-tête (titre, niveaux, tutoriel, réglages, thème), bouton de la grille du jour et classement.
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { LEVEL_NAMES, LEVELS, type Level } from '@/games/killer/types';
import {
  closeTuto, dailyButton, loadBoard, newGame, openNameModal, openTuto, showModal, startDaily, toggleTheme, useStore, type BoardTab
} from '@/state/store';
import { alpha, cardShadow, mix } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { IconHelp, IconMoon, IconPlay, IconSettings, IconSun } from './icons';
import { Btn, Card, CardTitle, Seg, T } from './ui';

/* ---------- en-tête ---------- */
export function Header({ width, phone }: { width: number; phone: boolean }) {
  const t = useTheme();
  const uiLevel = useStore(s => s.uiLevel);
  const tutoOpen = useStore(s => s.tutoOpen);
  const dark = t.mode === 'dark';
  const roundBtn = { width: 40, height: 40, borderRadius: 20, backgroundColor: t.c.panel, alignItems: 'center' as const, justifyContent: 'center' as const, ...cardShadow(t) };

  const title = t.f.netro ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: phone ? 'auto' : undefined }}>
      <T mono style={{ fontSize: 20, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 2.8 }}>Killer Sudoku</T>
      <View style={{ width: 8, height: 8, borderRadius: 4, marginLeft: 6, backgroundColor: t.c.accent }} />
    </View>
  ) : (
    <T style={{ fontSize: 24.8, fontWeight: '700', letterSpacing: 0.25, marginRight: phone ? 'auto' : undefined }}>
      Killer <T style={{ fontSize: 24.8, fontWeight: '700', color: t.c.accent }}>Sudoku</T>
    </T>
  );

  const levels = (
    <View style={[{ flexDirection: 'row', gap: 2, padding: 4, backgroundColor: t.c.panel, borderRadius: 999 }, cardShadow(t), phone && { width: '100%', order: 1 } as object]}>
      {LEVELS.map(l => {
        const on = l === uiLevel;
        return (
          <Btn key={l} onPress={() => newGame(l)}
            style={[{ paddingVertical: 8, paddingHorizontal: phone ? 4 : 15, borderRadius: 999, alignItems: 'center' }, phone && { flex: 1 }, on && { backgroundColor: t.c.accent }]}>
            <T style={{ fontWeight: '600', color: on ? t.c.accentInk : t.c.muted }}>{LEVEL_NAMES[l]}</T>
          </Btn>
        );
      })}
    </View>
  );

  const tutoBtn = (
    <Btn onPress={() => (tutoOpen ? closeTuto() : openTuto())} accessibilityLabel="Tutoriel"
      style={[{ height: 40, borderRadius: 999, backgroundColor: t.c.panel, flexDirection: 'row', alignItems: 'center', gap: 6 },
        phone ? { width: 40, justifyContent: 'center' } : { paddingHorizontal: 14 }, cardShadow(t)]}>
      <IconHelp color={t.c.accent} />
      {phone ? null : <T style={{ fontWeight: '600' }}>Tutoriel</T>}
    </Btn>
  );
  const icons = (
    <>
      {tutoBtn}
      <Btn onPress={() => showModal('settings')} accessibilityLabel="Réglages" style={roundBtn}><IconSettings color={t.c.ink} /></Btn>
      <Btn onPress={() => toggleTheme(dark)} accessibilityLabel="Basculer le thème" style={roundBtn}>
        {dark ? <IconSun color={t.c.ink} /> : <IconMoon color={t.c.ink} />}
      </Btn>
    </>
  );

  return (
    <View style={{ width, alignSelf: 'center', paddingTop: 18, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      {title}
      {phone ? (<>{levels}{icons}</>) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{levels}{icons}</View>
      )}
    </View>
  );
}

/* ---------- bouton de la grille du jour ---------- */
export function DailyBox() {
  const t = useTheme();
  const player = useStore(s => s.player);
  const me = useStore(s => s.me);
  const meErr = useStore(s => s.meErr);
  const G = useStore(s => s.G);
  const d = dailyButton({ player, me, meErr, G });
  const glow = useSharedValue(0);
  const classicCta = d.cta && !t.f.netro;
  useEffect(() => {
    // halo qui respire (Classique seulement : retiré en Netro)
    glow.value = classicCta ? withRepeat(withSequence(withTiming(1, { duration: 1300 }), withTiming(0, { duration: 1300 })), -1) : 0;
  }, [classicCta, glow]);
  const aGlow = useAnimatedStyle(() => ({ opacity: glow.value }));

  const fg = d.cta ? (t.f.netro ? t.c.panel : t.c.accentInk) : t.c.ink;
  const sub = d.cta ? fg : t.c.muted;
  const bg = d.cta
    ? (t.f.netro ? { backgroundColor: t.c.ink } : { backgroundImage: `linear-gradient(135deg, ${t.c.accent}, ${mix(t.c.accent, '#9b4dff', 0.7)})` })
    : { backgroundColor: t.c.panel };
  return (
    <View>
      {classicCta ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: -5, borderRadius: t.r.card + 5, backgroundColor: alpha(t.c.accent, 0.22) }, aGlow]} /> : null}
      <Btn onPress={startDaily} disabled={!d.can}
        style={[{ width: '100%', borderRadius: t.r.card, paddingVertical: d.cta ? 16 : 13, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }, bg, cardShadow(t)]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T mono style={{ fontSize: 11.2, textTransform: 'uppercase', letterSpacing: 11.2 * (t.f.netro ? 0.12 : 0.08), fontWeight: '700', color: sub, opacity: d.cta ? 0.85 : 1 }}>{d.kick}</T>
          <T style={{ fontSize: d.cta ? 17.9 : 16, fontWeight: '700', color: fg }}>{d.title}</T>
          <T style={{ fontSize: 12.8, color: sub, opacity: d.cta ? 0.85 : 1 }}>{d.txt}</T>
        </View>
        {d.cta ? (
          <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.f.netro ? t.c.accent : 'rgba(255,255,255,0.2)' }}>
            <IconPlay color={t.f.netro ? t.c.accentInk : fg} />
          </View>
        ) : null}
      </Btn>
    </View>
  );
}

/* ---------- classement ---------- */
const TABS: { key: BoardTab; label: string }[] = [
  { key: 'daily', label: 'Du jour' }, ...LEVELS.map(l => ({ key: l as Level, label: LEVEL_NAMES[l] }))
];

export function Leaderboard({ fill }: { fill?: boolean }) {
  const t = useTheme();
  const board = useStore(s => s.board);
  const player = useStore(s => s.player);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (board.tick) pulse.value = withSequence(withTiming(1.3, { duration: 300 }), withTiming(1, { duration: 300 }));
  }, [board.tick, pulse]);
  const aDot = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const rowR = t.f.netro ? 14 : 8;
  return (
    <Card style={[{ paddingTop: 14, paddingHorizontal: 12, paddingBottom: 10 }, fill && { flex: 1, minHeight: 280 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 2 }}>
        <CardTitle>Classement</CardTitle>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: board.live === 'on' ? t.c.ok : t.c.err }, aDot]} />
          <T muted style={{ fontSize: 11.2, fontWeight: '600' }}>{board.live === 'on' ? 'auto · 30 s' : 'hors ligne'}</T>
        </View>
      </View>
      <Seg items={TABS} value={board.tab} onChange={k => loadBoard(k)} style={{ marginTop: 10, marginBottom: 6 }} itemStyle={{ flex: 1, paddingHorizontal: 2 }} />
      <T muted style={{ fontSize: 12.2, marginHorizontal: 2, marginBottom: 6, minHeight: 15 }}>{board.sub}</T>
      <ScrollView style={fill ? { flex: 1 } : { maxHeight: 420 }} nestedScrollEnabled>
        {board.rows ? board.rows.map((r, n) => {
          const me = r.cls.includes('me'), lost = r.cls.includes('lost'), top = r.cls.includes('top');
          return (
            <View key={n} style={{
              flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingVertical: 6, paddingHorizontal: 7, borderRadius: rowR,
              backgroundColor: n % 2 === 0 ? t.c.btn : 'transparent', borderWidth: me ? 2 : 0, borderColor: t.c.accent
            }}>
              <T style={{ width: 28, fontSize: 14, fontWeight: '700', color: top ? t.c.accent : t.c.muted, fontVariant: ['tabular-nums'] }}>{r.rk}</T>
              <T numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: '600' }}>{r.name}</T>
              <T style={{ fontSize: 14, fontWeight: lost ? '500' : '700', color: lost ? t.c.muted : t.c.ink, fontVariant: ['tabular-nums'] }}>
                {r.time}{r.extra ? <T muted style={{ fontSize: 14, fontWeight: '500' }}>{'  ' + r.extra}</T> : null}
              </T>
            </View>
          );
        }) : <T muted style={{ textAlign: 'center', fontSize: 14, paddingVertical: 6 }}>{board.message}</T>}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 8, paddingHorizontal: 2, borderTopWidth: 1, borderTopColor: t.c.thin }}>
        {player ? (
          <T muted style={{ fontSize: 12.8 }}>Joueur : <T style={{ fontSize: 12.8, fontWeight: '700' }}>{player.name}</T></T>
        ) : (
          <>
            <T muted style={{ fontSize: 12.8 }}>Pas encore de pseudo</T>
            <Btn onPress={openNameModal} style={{ borderRadius: rowR, backgroundColor: t.c.accent, paddingVertical: 6, paddingHorizontal: 10 }}>
              <T style={{ color: t.c.accentInk, fontWeight: '600', fontSize: 12.8 }}>Choisir un pseudo</T>
            </Btn>
          </>
        )}
      </View>
    </Card>
  );
}
