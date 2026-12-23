// Profil : pseudo (ouvre le compte) et records. Série, jokers, nombre de grilles et courbe sont des emplacements réservés.
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Btn, Card, Kick, Screen, ScreenTitle, Soon, T } from '@/components/ui';
import { fmtTime } from '@/games/killer/game';
import { LEVEL_NAMES, LEVELS } from '@/games/killer/types';
import { API_URL } from '@/online/config';
import { openNameModal, showModal, useStore } from '@/state/store';
import { useTheme } from '@/theme/useTheme';

export default function Profile() {
  const t = useTheme();
  const player = useStore(s => s.player);
  const best = useStore(s => s.best);
  return (
    <Screen>
      <View style={{ height: 52, justifyContent: 'center' }}><ScreenTitle>Profil</ScreenTitle></View>

      <Card style={{ padding: 0, flexDirection: 'row', alignItems: 'center' }}>
        <Btn onPress={() => showModal('account')} accessibilityRole="button" accessibilityLabel={player ? `Mon compte : ${player.name}` : 'Mon compte'} hoverStyle={{ backgroundColor: t.c.btn }}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: t.r.card }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.inv }}>
            <T mono style={{ fontSize: 18, fontWeight: '700', color: t.c.invInk }}>{player ? player.name.slice(0, 1).toUpperCase() : '?'}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T numberOfLines={1} style={{ fontSize: 17, lineHeight: 23, fontWeight: '700' }}>{player ? player.name : 'Sans pseudo'}</T>
            <T muted style={{ fontSize: 12.5, lineHeight: 17 }}>{player || !API_URL ? '— grilles finies' : 'Il sert à la grille du jour et au classement'}</T>
          </View>
          {player || !API_URL ? <T muted style={{ fontSize: 15 }}>›</T> : null}
        </Btn>
        {!player && API_URL ? (
          <Btn onPress={openNameModal} accessibilityRole="button" accessibilityLabel="Choisir un pseudo" style={{ height: 44, marginRight: 14, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: t.c.primary }}>
            <T style={{ fontSize: 14, fontWeight: '600', color: t.c.primaryInk }}>Choisir</T>
          </Btn>
        ) : null}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['Série', 'Record', 'Jokers'].map(k => (
          <Card key={k} style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 10 }}>
            <Kick style={{ fontSize: 10 }}>{k}</Kick>
            <T mono accessibilityLabel={k + ' : bientôt disponible'} style={{ fontSize: 24, lineHeight: 30, fontWeight: '700', marginTop: 2, color: t.c.muted }}>—</T>
          </Card>
        ))}
      </View>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Kick>30 derniers jours</Kick><Soon /></View>
        <View style={{ height: 70, marginTop: 8, justifyContent: 'center' }}>
          <Svg width="100%" height="100%" viewBox="0 0 330 70" preserveAspectRatio="none" style={{ position: 'absolute' }}>
            <Path d="M0 35H330" stroke={t.c.off} strokeWidth={2} strokeDasharray={[2, 8]} strokeLinecap="round" /><Path d="M0 69.5H330" stroke={t.c.thin} />
          </Svg>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          {LEVELS.map(l => (
            <View key={l} accessible accessibilityLabel={`Record ${LEVEL_NAMES[l]} : ${best[l] ? fmtTime(best[l]) : 'aucun'}`}
              style={{ flex: 1, alignItems: 'center', borderRadius: 12, paddingVertical: 7, paddingHorizontal: 4, backgroundColor: t.c.btn }}>
              <T style={{ fontSize: 11, lineHeight: 15, fontWeight: '600', color: t.c.muted2 }}>{LEVEL_NAMES[l]}</T>
              <T mono style={{ fontSize: 14.5, lineHeight: 19, fontWeight: '700' }}>{best[l] ? fmtTime(best[l]) : '—'}</T>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
