// Écran de fin de partie (gagnée ou perdue), affiché par-dessus la partie.
// Série, moyenne personnelle, historique et partage sont des emplacements réservés : rien n'est encore calculé.
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { fmtTime, MAX_MISTAKES } from '@/games/killer/game';
import { LEVEL_NAMES } from '@/games/killer/types';
import { fmtCountdown } from '@/online/daily';
import { endToBoard, leaveEnd, playLevel } from '@/state/nav';
import { restart, toast, useStore } from '@/state/store';
import { useTheme } from '@/theme/useTheme';
import { IconClose, IconShare } from './icons';
import { useNextDailyLeft } from './Online';
import { BigBtn, Btn, Card, Kick, RoundBtn, Screen, Soon, T } from './ui';

const FADE_IN = { animationName: { from: { opacity: 0 } }, animationDuration: 260, animationTimingFunction: 'ease-out' } as const;

function Tile({ big, small, unit, soon }: { big: string; small?: string; unit: string; soon?: boolean }) {
  const t = useTheme();
  return (
    <Card style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' }}>
      <T mono numberOfLines={1} style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: soon ? t.c.muted : t.c.ink }}>
        {big}{small ? <T mono style={{ fontSize: 14, fontWeight: '700', color: t.c.muted }}>{small}</T> : null}
      </T>
      <T muted style={{ fontSize: 12, lineHeight: 16 }}>{unit}</T>
    </Card>
  );
}

export function EndScreen() {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const e = useStore(s => s.end);
  const left = useNextDailyLeft(!!e?.daily);
  if (!e) return null;
  const won = e.kind === 'won', lvl = LEVEL_NAMES[e.level], time = fmtTime(e.seconds);
  const chartH = height < 740 ? 64 : 108;
  return (
    <Animated.View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, zIndex: 40, ...FADE_IN }}>
      <Screen gap={12} bottom={28}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.accent }} />
            <Kick>{e.daily ? 'Grille du jour' : 'Partie libre'} · {lvl}</Kick>
          </View>
          <RoundBtn label="Fermer" onPress={leaveEnd}><IconClose size={18} color={t.c.ink} /></RoundBtn>
        </View>

        <View style={{ alignItems: 'center', paddingTop: 8, paddingBottom: 4 }}>
          <T mono accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28, fontWeight: '500', letterSpacing: 3, textTransform: 'uppercase' }}>{won ? 'Grille finie' : 'Partie perdue'}</T>
          <T mono style={{ fontSize: time.length > 5 ? 56 : 72, lineHeight: 78, fontWeight: '700', marginTop: 6, letterSpacing: -1.4, fontVariant: ['tabular-nums'] }}>{time}</T>
          <View style={{ marginTop: 8, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.c.inv }}>
            <T style={{ fontSize: 13.5, lineHeight: 18, fontWeight: '600', color: t.c.invInk }}>
              {!won ? <><T mono style={{ fontSize: 13.5, color: t.c.invInk }}>{e.progress}</T> de la grille complétée</>
                : e.record ? `Nouveau record ${lvl}` : <T style={{ fontSize: 13.5, color: t.c.invMuted }}>Écart avec ta moyenne {lvl} : bientôt</T>}
            </T>
          </View>
          {e.note ? <T muted style={{ fontSize: 13, lineHeight: 18, marginTop: 8, textAlign: 'center' }}>{e.note}</T> : null}
        </View>

        <Card style={{ paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Kick>Toi contre toi</Kick><Soon /></View>
            <T muted style={{ fontSize: 11.5 }}>record <T mono style={{ fontSize: 11.5 }}>{e.best}</T></T>
          </View>
          {/* emplacement de l'historique : sept barres vides, plus le temps de cette partie */}
          <View style={{ height: chartH, flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 12, borderBottomWidth: 1, borderBottomColor: t.c.thin }}>
            {Array.from({ length: 8 }, (_, i) => {
              const now = i === 7;
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <T mono numberOfLines={1} style={{ fontSize: 10, lineHeight: 13, color: now ? t.c.accent : t.c.muted }}>{now ? time : '—'}</T>
                  <View style={{ width: '100%', height: now ? chartH * 0.6 : 10, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: now ? t.c.accent : t.c.thin }} />
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
            <T muted style={{ fontSize: 11 }}>tes 8 dernières {lvl}</T><T muted style={{ fontSize: 11 }}>cette partie</T>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {e.daily
            ? <Tile big={e.rank ? '#' + e.rank : '—'} unit={e.total ? 'sur ' + e.total : 'rang du jour'} />
            : <Tile big={String(e.hints)} unit={e.hints > 1 ? 'indices' : 'indice'} />}
          <Tile big={String(e.mistakes)} small={'/' + MAX_MISTAKES} unit={e.mistakes > 1 ? 'erreurs' : 'erreur'} />
          <Tile big="—" unit="jours de série" soon />
        </View>

        <View style={{ flex: 1 }} />

        {e.daily ? (
          <T muted style={{ fontSize: 13, textAlign: 'center' }}>Nouvelle grille dans <T mono style={{ fontSize: 13, fontWeight: '700' }}>{fmtCountdown(left)}</T></T>
        ) : (
          <Btn onPress={endToBoard} accessibilityRole="link" style={{ alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12 }}>
            <T muted style={{ fontSize: 13.5, fontWeight: '600', textDecorationLine: 'underline' }}>Voir le classement</T>
          </Btn>
        )}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {won || e.daily ? (
            <BigBtn kind="panel" height={52} label="Partager" onPress={() => toast('Le partage arrive bientôt')} icon={<IconShare color={t.c.muted} />} textStyle={{ color: t.c.muted }} style={{ flex: 1 }} />
          ) : <BigBtn kind="panel" height={52} label="Recommencer" onPress={restart} style={{ flex: 1 }} />}
          {e.daily
            ? <BigBtn height={52} label="Voir le classement" onPress={endToBoard} style={{ flex: 1.3 }} />
            : <BigBtn height={52} label="Nouvelle partie" onPress={() => playLevel(e.level)} style={{ flex: 1.3 }} />}
        </View>
      </Screen>
    </Animated.View>
  );
}
