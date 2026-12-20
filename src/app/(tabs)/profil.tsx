// Profil : pseudo, records et réglages. Série, jokers, nombre de grilles et courbe sont des emplacements réservés.
import { useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Btn, Card, Kick, Screen, ScreenTitle, Soon, T } from '@/components/ui';
import { fmtTime } from '@/games/killer/game';
import { LEVEL_NAMES, LEVELS } from '@/games/killer/types';
import { API_URL } from '@/online/config';
import { openNameModal, openTuto, setTheme, showModal, useStore, type ThemeOpt } from '@/state/store';
import { useTheme } from '@/theme/useTheme';

const THEMES: ThemeOpt[] = ['auto', 'light', 'dark'];
const THEME_NAMES: Record<ThemeOpt, string> = { auto: 'Auto', light: 'Clair', dark: 'Sombre' };

function Row({ label, value = '›', onPress, h }: { label: string; value?: string; onPress: () => void; h: number }) {
  const t = useTheme();
  return (
    <Btn onPress={onPress} accessibilityRole="button" accessibilityLabel={value === '›' ? label : `${label} : ${value}`} hoverStyle={{ backgroundColor: t.c.btn }}
      style={{ height: h, paddingHorizontal: 12, borderRadius: t.r.btn, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <T style={{ fontSize: 15 }}>{label}</T><T muted style={{ fontSize: 15 }}>{value}</T>
    </Btn>
  );
}

export default function Profile() {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const player = useStore(s => s.player);
  const best = useStore(s => s.best);
  const theme = useStore(s => s.opts.theme);
  const small = height < 780, rowH = height < 700 ? 40 : small ? 42 : 46;
  const chartH = height < 700 ? 0 : small ? 36 : 70;   // petit téléphone : la courbe laisse sa place aux réglages
  return (
    <Screen>
      <View style={{ height: 52, justifyContent: 'center' }}><ScreenTitle>Profil</ScreenTitle></View>

      <Card style={{ paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.inv }}>
          <T mono style={{ fontSize: 18, fontWeight: '700', color: t.c.invInk }}>{player ? player.name.slice(0, 1).toUpperCase() : '?'}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T numberOfLines={1} style={{ fontSize: 17, lineHeight: 23, fontWeight: '700' }}>{player ? player.name : 'Sans pseudo'}</T>
          <T muted style={{ fontSize: 12.5, lineHeight: 17 }}>{player || !API_URL ? '— grilles finies' : 'Il sert à la grille du jour et au classement'}</T>
        </View>
        {!player && API_URL ? (
          <Btn onPress={openNameModal} accessibilityRole="button" accessibilityLabel="Choisir un pseudo" style={{ height: 44, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: t.c.primary }}>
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
        {chartH ? (
          <View style={{ height: chartH, marginTop: 8, justifyContent: 'center' }}>
            <Svg width="100%" height="100%" viewBox="0 0 330 70" preserveAspectRatio="none" style={{ position: 'absolute' }}>
              <Path d="M0 35H330" stroke={t.c.off} strokeWidth={2} strokeDasharray={[2, 8]} strokeLinecap="round" /><Path d="M0 69.5H330" stroke={t.c.thin} />
            </Svg>
          </View>
        ) : null}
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

      <Card style={{ padding: 6 }}>
        <Kick style={{ paddingTop: 8, paddingHorizontal: 12, paddingBottom: 2 }}>Réglages</Kick>
        <Row h={rowH} label="Thème" value={THEME_NAMES[theme]} onPress={() => setTheme(THEMES[(THEMES.indexOf(theme) + 1) % 3])} />
        <Row h={rowH} label="Options de jeu" onPress={() => showModal('settings')} />
        <Row h={rowH} label="Tutoriel" onPress={openTuto} />
        <Row h={rowH} label="Mon compte" onPress={() => showModal('account')} />
      </Card>
    </Screen>
  );
}
