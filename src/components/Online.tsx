// Carte de la grille du jour (accueil) et lignes du classement.
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { LEVEL_NAMES } from '@/games/killer/types';
import { dailyEndsAt, fmtCountdown, nextDailyAt } from '@/online/daily';
import { playDaily } from '@/state/nav';
import { dailyState, loadBoard, refreshOnline, shortDate, useStore, type BoardRow } from '@/state/store';
import { cardShadow } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { dailyMatrix } from './dailyMatrix';
import { IconPlay, IconTimer } from './icons';
import { Btn, Kick, T } from './ui';

/** Temps restant (ms) avant la grille qui suit celle du jour `date`, à la seconde. Sans date connue : prochain minuit à Paris.
 *  Arrivé à zéro, on recharge le profil et le classement ; si le serveur n'a pas encore changé de jour,
 *  le rafraîchissement automatique (30 s) prend le relais, et la nouvelle date relance le décompte. */
function useNextDailyLeft(date?: string | null) {
  const [now, setNow] = useState(Date.now);
  const [fallback] = useState(() => nextDailyAt(Date.now()));
  const target = date ? dailyEndsAt(date) : fallback;
  useEffect(() => {
    let asked = false;
    const upd = () => {
      setNow(Date.now());
      if (asked || Date.now() < target) return;
      asked = true;
      if (useStore.getState().player) refreshOnline();
      loadBoard(null, true);
    };
    upd();
    const iv = setInterval(upd, 1000);
    return () => clearInterval(iv);
  }, [target]);
  return target - now;
}

/** Compte à rebours isolé pour ne redessiner que lui chaque seconde. */
export function NextDaily({ date, compact, center, color, sub }: { date?: string | null; compact?: boolean; center?: boolean; color: string; sub: string }) {
  const left = useNextDailyLeft(date);
  const over = left <= 0;
  const label = over ? 'Nouvelle grille disponible' : 'Prochaine grille dans';
  const min = Math.ceil(left / 60000);
  const a11y = { accessible: true, accessibilityRole: 'timer' as const, accessibilityLabel: over ? label : `${label} ${Math.floor(min / 60)} h ${min % 60} min` };
  const digits = (size: number) => (
    <T mono numberOfLines={1} style={{ fontSize: size, lineHeight: Math.round(size * 1.25), fontWeight: '700', color, fontVariant: ['tabular-nums'] }}>{fmtCountdown(left)}</T>
  );
  if (compact) return (
    <View {...a11y} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
      <IconTimer color={sub} />
      {over ? <T style={{ flexShrink: 1, fontSize: 13, color: sub }}>{label}</T> : digits(13)}
    </View>
  );
  return (
    <View {...a11y} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: center ? 'center' : 'space-between', gap: 10 }}>
      <T style={{ fontSize: 13, lineHeight: 18, color: sub }}>{label}</T>
      {over ? null : digits(center ? 20 : 16)}
    </View>
  );
}

/** Le jour du mois de la grille publiée, y compris le zéro initial. */
function DayMatrix({ date, ink }: { date?: string | null; ink: string }) {
  const t = useTheme();
  const dots = useMemo(() => dailyMatrix(date), [date]);
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '44%' }}>
      <Svg width="100%" height="100%" viewBox="0 0 139 174" preserveAspectRatio="xMidYMid meet">
        <Path d={dots.off} fill="none" stroke={ink} strokeOpacity={0.18} strokeWidth={3.1} strokeLinecap="round" />
        {dots.on ? <Path d={dots.on} fill="none" stroke={t.c.accent} strokeWidth={8.5} strokeLinecap="round" /> : null}
      </Svg>
    </View>
  );
}

/** Matrice sur l'accueil. Les deux issues de la partie ont la même présentation. */
export function DailyCard({ compact = false }: { compact?: boolean }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const narrow = width <= 360;
  const player = useStore(s => s.player), me = useStore(s => s.me), meErr = useStore(s => s.meErr), G = useStore(s => s.G);
  const unsent = useStore(s => s.unsent);
  const info = useStore(s => s.dailyInfo);
  const d = dailyState({ player, me, meErr, G, unsent });
  const done = d.state === 'won' || d.state === 'lost' || d.state === 'unsent';
  const date = me?.date ?? (d.state === 'playing' ? G?.daily?.date : null) ?? info?.date;
  const level = d.level ?? info?.level;
  const ink = done ? t.c.ink : t.c.invInk, sub = done ? t.c.muted : t.c.invMuted;
  const cta = { join: 'Jouer', todo: 'Jouer', playing: 'Reprendre', started: 'Reprendre', unsent: 'Envoyer', loading: '', won: '', lost: '' }[d.state];
  const hint = {
    join: 'Pseudo requis', playing: 'Chrono en cours', started: 'Chrono en cours', unsent: 'Résultat en attente',
    loading: d.msg, todo: '', won: '', lost: ''
  }[d.state];

  return (
    <View style={[{ borderRadius: t.r.card, overflow: 'hidden', backgroundColor: done ? t.c.panel : t.c.inv }, done && cardShadow(t)]}>
      <DayMatrix date={date} ink={ink} />
      <View style={{
        width: '56%', paddingLeft: narrow ? 12 : 21, paddingRight: 4, paddingVertical: compact ? 12 : narrow ? 16 : 21,
        minHeight: done ? 145 : compact ? 156 : 180, justifyContent: cta ? 'space-between' : 'center', gap: compact ? 8 : 14
      }}>
        <View style={{ gap: done ? 8 : 4 }}>
          <Kick accessibilityLabel={date ? 'Grille du jour, ' + shortDate(date) : 'Grille du jour'}
            style={[{ color: sub }, narrow && { letterSpacing: 0.55 }]}>Grille du jour</Kick>
          <T mono accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
            style={{ fontSize: Math.min(30, Math.max(23, width * 0.07)), lineHeight: 38, fontWeight: '700', letterSpacing: 0.6, color: ink }}>
            {done ? 'Terminée' : level ? LEVEL_NAMES[level] : '—'}
          </T>
          {hint ? <T style={{ fontSize: 13, lineHeight: 18, color: sub }}>{hint}</T> : null}
          <NextDaily compact date={date} color={sub} sub={sub} />
        </View>
        {cta ? (
          <Btn onPress={playDaily} accessibilityRole="button" accessibilityLabel={d.state === 'unsent' ? 'Envoyer le résultat de la grille du jour' : cta + ' la grille du jour'} hoverStyle={{ opacity: 0.9 }}
            style={{ alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, paddingLeft: narrow ? 13 : 20, paddingRight: narrow ? 13 : 18,
              borderRadius: t.r.pill, flexDirection: 'row', alignItems: 'center', gap: narrow ? 5 : 8, backgroundColor: t.c.accent }}>
            <T numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1, fontSize: narrow ? 14 : 15, fontWeight: '700', color: t.c.accentInk }}>{cta}</T>
            <IconPlay size={17} color={t.c.accentInk} />
          </Btn>
        ) : null}
      </View>
    </View>
  );
}

/** Ligne du classement. pinned : ligne du joueur épinglée sous le top 10, avec son pourcentage (pct) à la place du
 *  nombre de parties. Ses marges reprennent celles du tableau (carte : 8) pour que les colonnes tombent l'une sous l'autre. */
export function RankRow({ r, striped, height, pinned, pct }: { r: BoardRow; striped?: boolean; height: number; pinned?: boolean; pct?: string }) {
  const t = useTheme();
  const me = pinned || r.cls.includes('me'), lost = r.cls.includes('lost'), top = r.cls.includes('top');
  return (
    <View style={{
      height, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: pinned ? 18 : me ? 10 : 12, borderRadius: pinned ? t.r.btn + 2 : t.r.btn,
      backgroundColor: pinned ? t.c.panel : striped ? t.c.btn : 'transparent', borderWidth: me ? 2 : 0, borderColor: t.c.accent
    }}>
      <T mono numberOfLines={1} style={{ width: 34, fontSize: 14.5, fontWeight: '700', color: top ? t.c.accent : t.c.muted }}>{r.rk}</T>
      <T numberOfLines={1} style={{ flex: 1, fontSize: 14.5, fontWeight: pinned ? '700' : '600' }}>{r.name}</T>
      {pinned ? pct ? <T accessibilityLabel={`parmi les ${pct} premiers`} style={{ fontSize: 12, color: t.c.accent, opacity: 0.9 }}>{pct}</T> : null
        : r.extra ? <T muted style={{ fontSize: 12 }}>{r.extra}</T> : null}
      <T mono style={{ fontSize: 14.5, fontWeight: lost ? '500' : '700', color: lost ? t.c.muted : t.c.ink, fontVariant: ['tabular-nums'] }}>{r.time}</T>
    </View>
  );
}
