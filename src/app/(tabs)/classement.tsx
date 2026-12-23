// Classement : top 10 et ligne du joueur toujours épinglée dessous, sans liste qui défile. Le filtre « Amis » est un emplacement réservé.
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RankRow } from '@/components/Online';
import { SegTabs } from '@/components/SegTabs';
import { BigBtn, Btn, Card, Screen, ScreenTitle, T } from '@/components/ui';
import { LEVEL_NAMES, LEVELS, type Level } from '@/games/killer/types';
import { loadBoard, openNameModal, toast, useStore, type BoardTab } from '@/state/store';
import { useTheme } from '@/theme/useTheme';

const TABS: { key: BoardTab; label: string }[] = [
  { key: 'daily', label: 'Jour' }, ...LEVELS.map(l => ({ key: l as Level, label: LEVEL_NAMES[l] }))
];

export default function Ranking() {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const board = useStore(s => s.board);
  const player = useStore(s => s.player);
  // petit téléphone : lignes un peu plus serrées (364 = tout le reste de l'écran, barre d'onglets comprise)
  const rowH = Math.max(29, Math.min(36, (height - insets.top - insets.bottom - 364) / 10));
  const rows = board.rows || [];
  const me = rows.find(r => r.cls.includes('me'));
  // place du joueur parmi ceux qui ont un temps (les grilles du jour perdues n'ont pas de rang)
  const pct = me && typeof me.rk === 'number' ? `${Math.ceil(100 * me.rk / rows.filter(r => typeof r.rk === 'number').length)} %` : undefined;
  return (
    <Screen>
      <View style={{ height: 52, justifyContent: 'center' }}><ScreenTitle>Classement</ScreenTitle></View>

      <SegTabs items={TABS} index={TABS.findIndex(x => x.key === board.tab)} height={36} onPress={loadBoard} />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
        {/* nombre de joueurs : posé juste au-dessus du tableau */}
        <T muted numberOfLines={1} style={{ flex: 1, alignSelf: 'flex-end', marginBottom: -4, fontSize: 12.5 }}>{board.sub}</T>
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
      ) : (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            {[0, 1, 2].map(n => <View key={n} style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: t.c.muted }} />)}
          </View>
          <RankRow pinned height={48} r={me ? { ...me, name: 'Toi' } : { cls: 'lost', rk: '—', name: 'Toi', time: '—' }} pct={pct} />
        </View>
      )}
    </Screen>
  );
}
