// Accueil (onglet Jouer) : série et jokers (emplacements réservés), grille du jour, nouvelle partie, reprise.
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconGear, IconPlay } from '@/components/icons';
import { DailyCard } from '@/components/Online';
import { BigBtn, Card, Kick, RoundBtn, Screen, ScreenTitle, Soon, T } from '@/components/ui';
import { fmtTime } from '@/games/killer/game';
import { LEVEL_NAMES } from '@/games/killer/types';
import { API_URL } from '@/online/config';
import { resumeGame } from '@/state/nav';
import { dailyState, shortDate, showModal, useStore } from '@/state/store';
import { useTheme } from '@/theme/useTheme';

/** Série de jours et jokers : dessinés, pas encore calculés. */
function StreakCards() {
  const t = useTheme();
  const today = (new Date().getDay() + 6) % 7;   // 0 = lundi
  const card = { flex: 1, paddingBottom: 12, gap: 5 };
  const head = { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const };
  const num = { fontSize: 26, lineHeight: 34, fontWeight: '700' as const, color: t.c.muted };
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Card style={card}>
        <View style={head}><Kick>Série</Kick><Soon /></View>
        <T mono style={num}>— <T mono style={{ fontSize: 13, fontWeight: '500', color: t.c.muted }}>jours</T></T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', maxWidth: 128 }}>
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: i === today ? t.c.accent : t.c.thin }} />
          ))}
        </View>
      </Card>
      <Card style={card}>
        <View style={head}><Kick>Jokers</Kick><Soon /></View>
        <T mono style={num}>—</T>
        <View style={{ height: 14, justifyContent: 'center' }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: t.c.btn }} />
        </View>
      </Card>
    </View>
  );
}

export default function Home() {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const G = useStore(s => s.G), parked = useStore(s => s.parked);
  // la grille du jour se reprend sur sa carte, sauf celle d'un jour passé, qui n'y est plus
  const onCard = useStore(s => dailyState(s).state === 'playing');
  const live = G && !G.finished ? G : null;
  const resume = live ? (live.daily && onCard ? null : live) : parked;
  // Réserver la place de « Reprendre » sur les petits écrans sans réduire les cibles tactiles.
  const compact = !!resume && height - insets.top - insets.bottom < 680;
  const gap = compact ? 8 : 12;
  return (
    <Screen gap={gap} bottom={gap}>
      <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <ScreenTitle dot>Sudok</ScreenTitle>
        <RoundBtn label="Réglages" onPress={() => showModal('settings')}><IconGear color={t.c.ink} /></RoundBtn>
      </View>
      <StreakCards />
      {API_URL ? <DailyCard compact={compact} /> : null}
      <View style={{ flexGrow: 1, width: '100%', maxWidth: 280, alignSelf: 'center', justifyContent: 'center', gap, paddingVertical: compact ? 0 : 10 }}>
        <BigBtn height={60} onPress={() => showModal('levels')} style={{ borderRadius: t.r.card }}>
          <T style={{ fontSize: 18, fontWeight: '700', color: t.c.primaryInk }}>Nouvelle partie</T>
          <IconPlay size={18} color={t.c.primaryInk} />
        </BigBtn>
        {resume ? (
          <BigBtn kind="panel" height={50} onPress={() => resumeGame(!live)} style={{ borderRadius: t.r.card }}>
            <T style={{ fontSize: 15, fontWeight: '600' }}>Reprendre</T>
            <T mono style={{ fontSize: 15, fontWeight: '500', color: t.c.muted2 }}>{resume.daily ? shortDate(resume.daily.date) : LEVEL_NAMES[resume.level]} · {fmtTime(resume.elapsed)}</T>
          </BigBtn>
        ) : null}
      </View>
    </Screen>
  );
}
