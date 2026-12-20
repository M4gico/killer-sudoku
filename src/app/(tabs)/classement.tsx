// Classement : top 10 et ligne du joueur épinglée, sans liste qui défile. Le filtre « Amis » est un emplacement réservé.
import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { RankRow } from '@/components/Online';
import { BigBtn, Btn, Card, Screen, ScreenTitle, T } from '@/components/ui';
import { LEVEL_NAMES, LEVELS, type Level } from '@/games/killer/types';
import { loadBoard, openNameModal, toast, useStore, type BoardTab } from '@/state/store';
import { hairline } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const TABS: { key: BoardTab; label: string }[] = [
  { key: 'daily', label: 'Jour' }, ...LEVELS.map(l => ({ key: l as Level, label: LEVEL_NAMES[l] }))
];

function Live() {
  const t = useTheme();
  const live = useStore(s => s.board.live), tick = useStore(s => s.board.tick);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (tick) pulse.value = withSequence(withTiming(1.3, { duration: 300 }), withTiming(1, { duration: 300 }));
  }, [tick, pulse]);
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: live === 'on' ? t.c.ok : t.c.err }, dot]} />
      <T muted style={{ fontSize: 12, fontWeight: '600' }}>{live === 'on' ? 'auto · 30 s' : 'hors ligne'}</T>
    </View>
  );
}

export default function Ranking() {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const board = useStore(s => s.board);
  const player = useStore(s => s.player);
  const info = useStore(s => s.dailyInfo);
  const rowH = Math.max(30, Math.min(36, (height - 400) / 10));   // petit téléphone : lignes un peu plus serrées
  const rows = board.rows || [];
  const mine = rows.findIndex(r => r.cls.includes('me')), me = mine >= 0 ? rows[mine] : null;
  // place du joueur parmi ceux qui ont fini la grille du jour
  const share = me && board.tab === 'daily' && typeof me.rk === 'number' && info ? Math.ceil(100 * me.rk / info.finished) : 100;
  const pct = share <= 50 ? `top ${share} %` : undefined;
  return (
    <Screen>
      <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <ScreenTitle>Classement</ScreenTitle><Live />
      </View>

      <View accessibilityRole="tablist" style={[{ flexDirection: 'row', gap: 2, padding: 4, borderRadius: 999, backgroundColor: t.c.panel }, hairline(t)]}>
        {TABS.map(it => {
          const on = it.key === board.tab;
          return (
            <Btn key={it.key} onPress={() => loadBoard(it.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={4}
              style={{ flex: 1, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.c.primary : 'transparent' }}>
              <T numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: on ? t.c.primaryInk : t.c.muted }}>{it.label}</T>
            </Btn>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
        <T muted numberOfLines={1} style={{ flex: 1, fontSize: 12.5 }}>{board.sub}</T>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <View style={{ height: 28, paddingHorizontal: 10, borderRadius: 999, justifyContent: 'center', backgroundColor: t.c.thin }}><T style={{ fontSize: 12, fontWeight: '600' }}>Tous</T></View>
          <Btn onPress={() => toast('Le classement entre amis arrive bientôt')} accessibilityRole="button" accessibilityLabel="Amis, bientôt disponible" hitSlop={8}
            style={{ height: 28, paddingHorizontal: 10, borderRadius: 999, justifyContent: 'center', opacity: 0.6 }}><T muted style={{ fontSize: 12, fontWeight: '600' }}>Amis</T></Btn>
        </View>
      </View>

      <Card style={{ padding: 8, minHeight: rowH * 10 + 16 }}>
        {board.rows ? rows.slice(0, 10).map((r, n) => <RankRow key={n} r={r} striped={n % 2 === 0} height={rowH} />) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <T muted style={{ fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{board.message}</T>
          </View>
        )}
      </Card>

      {!player ? (
        <BigBtn label="Choisir un pseudo" onPress={openNameModal} style={{ marginTop: 4 }} />
      ) : mine >= 0 && mine < 10 ? null : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            {[0, 1, 2].map(n => <View key={n} style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: t.c.muted }} />)}
          </View>
          <RankRow pinned height={48} r={me ? { ...me, name: 'Toi' } : { cls: 'lost', rk: '—', name: 'Toi', time: '' }} extra={me ? pct : 'pas encore de temps'} />
        </>
      )}
    </Screen>
  );
}
