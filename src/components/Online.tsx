// Carte de la grille du jour (accueil) et lignes du classement.
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { fmtMs } from '@/games/killer/game';
import { LEVEL_NAMES } from '@/games/killer/types';
import { dailyEndsAt, fmtCountdown, nextDailyAt } from '@/online/daily';
import { playDaily } from '@/state/nav';
import { dailyState, loadBoard, refreshOnline, shortDate, useStore, type BoardRow } from '@/state/store';
import { alpha, cardShadow } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { IconPlay } from './icons';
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

/** Compte à rebours jusqu'à la prochaine grille du jour. big : grand chiffre avec son petit titre au-dessus ; sinon une ligne.
 *  À part de la carte, pour ne redessiner que lui chaque seconde. */
export function NextDaily({ date, big, center, color, sub }: { date?: string | null; big?: boolean; center?: boolean; color: string; sub: string }) {
  const left = useNextDailyLeft(date);
  const over = left <= 0;
  const label = over ? 'Nouvelle grille disponible' : 'Prochaine grille dans';
  const min = Math.ceil(left / 60000);
  const a11y = { accessible: true, accessibilityRole: 'timer' as const, accessibilityLabel: over ? label : `${label} ${Math.floor(min / 60)} h ${min % 60} min` };
  const digits = (size: number) => (
    <T mono numberOfLines={1} style={{ fontSize: size, lineHeight: Math.round(size * 1.25), fontWeight: '700', color, fontVariant: ['tabular-nums'] }}>{fmtCountdown(left)}</T>
  );
  if (big) return <View {...a11y} style={{ gap: 6 }}><Kick style={{ color: sub }}>{label}</Kick>{digits(44)}</View>;
  return (
    <View {...a11y} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: center ? 'center' : 'space-between', gap: 10 }}>
      <T style={{ fontSize: 13, lineHeight: 18, color: sub }}>{label}</T>
      {over ? null : digits(center ? 20 : 16)}
    </View>
  );
}

/** Carte noire tant qu'il y a une grille à jouer, compte à rebours en bas ; une fois la grille terminée, carte claire dont le
 *  compte à rebours est le grand chiffre. */
export function DailyCard({ compact = false }: { compact?: boolean }) {
  const t = useTheme();
  const player = useStore(s => s.player), me = useStore(s => s.me), meErr = useStore(s => s.meErr), G = useStore(s => s.G);
  const unsent = useStore(s => s.unsent);
  const info = useStore(s => s.dailyInfo);
  const d = dailyState({ player, me, meErr, G, unsent });
  const done = d.state === 'won' || d.state === 'lost';

  const level = d.level || (info && info.level), date = (me && me.date) || (d.state === 'playing' && G?.daily?.date) || (info && info.date);
  const lvl = level ? LEVEL_NAMES[level] : '';
  const ink = done ? t.c.ink : t.c.invInk, sub = done ? t.c.muted : t.c.invMuted;
  const bg = done ? { backgroundColor: t.c.panel, ...cardShadow(t) }
    : { backgroundColor: t.c.inv };
  const num = (txt: string) => <T mono style={{ fontSize: 12.5, color: ink }}>{txt}</T>;
  const stats = (
    <T style={{ fontSize: 13, lineHeight: 18, color: sub }}>
      {!info ? ' '
        : !info.finished ? 'Personne ne l\'a encore finie'
          : <>{info.finished} joueur{info.finished > 1 ? 's l\'ont finie' : ' l\'a finie'} · meilleur temps {num(fmtMs(info.bestMs || 0))}</>}
    </T>
  );
  const cta = { join: 'Jouer', todo: 'Jouer', playing: 'Reprendre', started: 'Reprendre', unsent: 'Envoyer', loading: '', won: '', lost: '' }[d.state];

  const box = [{ borderRadius: t.r.card, paddingVertical: compact ? 14 : 23, paddingHorizontal: 14, gap: compact ? 4 : 6 }, bg];

  if (done) return (
    <View style={box}>
      <NextDaily big date={date} color={ink} sub={sub} />
      <T style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', marginTop: 4 }}>
        {lvl} {d.state === 'won' ? <>réussie en <T mono style={{ fontSize: 15, fontWeight: '700' }}>{fmtMs(d.timeMs)}</T></> : 'perdue (3 erreurs)'}
      </T>
      {stats}
    </View>
  );
  return (
    <View style={box}>
      <Kick style={{ color: sub }}>Grille du jour{date ? ' · ' + shortDate(date) : ''}</Kick>
      <T mono accessibilityRole="header" style={{ fontSize: 30, lineHeight: 38, fontWeight: '700', letterSpacing: 0.6, color: ink }}>{lvl || '—'}</T>
      {stats}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: compact ? 4 : 10, minHeight: 44 }}>
        <T style={{ flex: 1, fontSize: 12.5, lineHeight: 17, color: sub }}>
          {d.state === 'join' ? 'Choisis d\'abord un pseudo pour participer'
            : d.state === 'loading' ? d.msg
              : d.state === 'todo' ? <>Ta moyenne en {lvl} : {num('—')}</>   /* emplacement réservé : moyenne personnelle */
                : d.state === 'unsent' ? 'Terminée, mais ton résultat n\'est pas encore envoyé'
                  : 'Le chrono tourne toujours !'}
        </T>
        {cta ? (
          <Btn onPress={playDaily} accessibilityRole="button" accessibilityLabel={d.state === 'unsent' ? 'Envoyer le résultat de la grille du jour' : cta + ' la grille du jour'} hoverStyle={{ opacity: 0.9 }}
            style={{ height: 44, paddingLeft: 20, paddingRight: 18, borderRadius: t.r.card, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.c.accent }}>
            <T style={{ fontSize: 15, fontWeight: '700', color: t.c.accentInk }}>{cta}</T>
            <IconPlay color={t.c.accentInk} />
          </Btn>
        ) : null}
      </View>
      <View style={{ marginTop: compact ? 4 : 8, paddingTop: compact ? 6 : 10, borderTopWidth: 1, borderTopColor: alpha(t.c.invInk, 0.18) }}>
        <NextDaily date={date} color={ink} sub={sub} />
      </View>
    </View>
  );
}

/** Ligne du classement. pinned : ligne du joueur épinglée sous le top 10. */
export function RankRow({ r, striped, height, pinned, extra }: { r: BoardRow; striped?: boolean; height: number; pinned?: boolean; extra?: string }) {
  const t = useTheme();
  const me = pinned || r.cls.includes('me'), lost = r.cls.includes('lost'), top = r.cls.includes('top');
  const more = extra ?? r.extra;
  return (
    <View style={{
      height, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: me ? 10 : 12, borderRadius: pinned ? t.r.btn + 2 : t.r.btn,
      backgroundColor: pinned ? t.c.panel : striped ? t.c.btn : 'transparent', borderWidth: me ? 2 : 0, borderColor: t.c.accent
    }}>
      <T mono numberOfLines={1} style={{ width: 34, fontSize: 14.5, fontWeight: '700', color: top || pinned ? t.c.accent : t.c.muted }}>{r.rk}</T>
      <T numberOfLines={1} style={{ flex: 1, fontSize: 14.5, fontWeight: pinned ? '700' : '600' }}>{r.name}</T>
      {more ? <T muted style={{ fontSize: 12 }}>{more}</T> : null}
      <T mono style={{ fontSize: 14.5, fontWeight: lost ? '500' : '700', color: lost ? t.c.muted : t.c.ink, fontVariant: ['tabular-nums'] }}>{r.time}</T>
    </View>
  );
}
