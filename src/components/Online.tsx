// Carte de la grille du jour (accueil) et lignes du classement.
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { fmtMs } from '@/games/killer/game';
import { LEVEL_NAMES } from '@/games/killer/types';
import { fmtCountdown, nextDailyAt } from '@/online/daily';
import { playDaily } from '@/state/nav';
import { dailyState, loadBoard, refreshOnline, shortDate, useStore, type BoardRow } from '@/state/store';
import { cardShadow } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { IconPlay } from './icons';
import { Btn, Kick, T } from './ui';

/** Temps restant avant la grille suivante (minuit à Paris), à la seconde, tant que `active`.
 *  Arrivé à zéro : on recharge le profil et le classement (toutes les 15 s tant que le serveur n'a pas changé de jour). */
export function useNextDailyLeft(active: boolean) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!active) return;
    const target = nextDailyAt(Date.now());
    let lastTry = 0;
    const upd = () => {
      const ms = target - Date.now();
      setLeft(ms);
      if (ms <= 0 && Date.now() - lastTry > 15000) { lastTry = Date.now(); refreshOnline(); loadBoard(null, true); }
    };
    upd();
    const iv = setInterval(upd, 1000);
    return () => clearInterval(iv);
  }, [active]);
  return left;
}

/** Carte noire tant qu'il y a une grille à jouer ; carte claire avec le compte à rebours une fois la grille terminée. */
export function DailyCard({ compact = false }: { compact?: boolean }) {
  const t = useTheme();
  const player = useStore(s => s.player), me = useStore(s => s.me), meErr = useStore(s => s.meErr), G = useStore(s => s.G);
  const info = useStore(s => s.dailyInfo);
  const d = dailyState({ player, me, meErr, G });
  const done = d.state === 'won' || d.state === 'lost';
  const left = useNextDailyLeft(done);

  const level = d.level || (info && info.level), date = (me && me.date) || (info && info.date);
  const lvl = level ? LEVEL_NAMES[level] : '';
  const ink = done ? t.c.ink : t.c.invInk, sub = done ? t.c.muted : t.c.invMuted;
  const bg = done ? { backgroundColor: t.c.panel, ...cardShadow(t) }
    : { backgroundColor: t.c.inv };
  const num = (txt: string) => <T mono style={{ fontSize: 12.5, color: ink }}>{txt}</T>;
  const cta = { join: 'Jouer', todo: 'Jouer', playing: 'Reprendre', started: 'Reprendre', loading: '', won: '', lost: '' }[d.state];

  return (
    <View style={[{ borderRadius: t.r.card, paddingVertical: compact ? 14 : 23, paddingHorizontal: 14, gap: compact ? 4 : 6 }, bg]}>
      <Kick style={{ color: sub }}>Grille du jour{date ? ' · ' + shortDate(date) : ''}</Kick>
      <T mono accessibilityRole="header" style={{ fontSize: 30, lineHeight: 38, fontWeight: '700', letterSpacing: 0.6, color: ink }}>{lvl || '—'}</T>
      <T style={{ fontSize: 13, lineHeight: 18, color: sub }}>
        {!info ? ' '
          : !info.finished ? 'Personne ne l\'a encore finie'
            : <>{info.finished} joueur{info.finished > 1 ? 's l\'ont finie' : ' l\'a finie'} · meilleur temps {num(fmtMs(info.bestMs || 0))}</>}
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10, minHeight: 44 }}>
        <T style={{ flex: 1, fontSize: 12.5, lineHeight: 17, color: sub }}>
          {d.state === 'join' ? 'Choisis d\'abord un pseudo pour participer'
            : d.state === 'loading' ? d.msg
              : d.state === 'todo' ? <>Ta moyenne en {lvl} : {num('—')}</>   /* emplacement réservé : moyenne personnelle */
                : d.state === 'won' ? <>Réussie en {num(fmtMs(d.timeMs))}{'\n'}Nouvelle grille dans {num(fmtCountdown(left))}</>
                  : d.state === 'lost' ? <>Perdue (3 erreurs){'\n'}Nouvelle grille dans {num(fmtCountdown(left))}</>
                    : 'Le chrono tourne toujours !'}
        </T>
        {cta ? (
          <Btn onPress={playDaily} accessibilityRole="button" accessibilityLabel={cta + ' la grille du jour'} hoverStyle={{ opacity: 0.9 }}
            style={{ height: 44, paddingLeft: 20, paddingRight: 18, borderRadius: t.r.card, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.c.accent }}>
            <T style={{ fontSize: 15, fontWeight: '700', color: t.c.accentInk }}>{cta}</T>
            <IconPlay color={t.c.accentInk} />
          </Btn>
        ) : null}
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
