// Colonne de jeu : barre d'état (niveau, erreurs, chrono, pause), pavé numérique, outils,
// carte d'indice et bloc-notes de cage.
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { cageIndex, fmtTime, MAX_MISTAKES } from '@/games/killer/game';
import { LEVEL_NAMES } from '@/games/killer/types';
import {
  clearHint, erase, hint, input, setCageNote, toggleNotes, togglePause, undo, useStore
} from '@/state/store';
import { mix } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { IconBulb, IconErase, IconPause, IconPencil, IconUndo } from './icons';
import { Btn, Card, CardTitle, T } from './ui';

/* ---------- barre d'état au-dessus du plateau ---------- */
export function StatusBar({ bw }: { bw: number }) {
  const t = useTheme();
  const G = useStore(s => s.G);
  const nGiven = G ? G.givens.filter(Boolean).length : 0;
  const info = G ? `${G.daily ? 'Grille du jour · ' : ''}${LEVEL_NAMES[G.level]} · ${nGiven} chiffre${nGiven > 1 ? 's' : ''} donné${nGiven > 1 ? 's' : ''} · ${G.cages.length} cages` : '—';
  const nm = G?.mistakes || 0;
  const inDaily = !!(G && G.daily && !G.finished);
  return (
    <View style={{ width: bw, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <T muted style={{ fontSize: 14.4, flexShrink: 1 }}>{info}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T style={{ fontWeight: '700', fontSize: 13.6, color: nm >= MAX_MISTAKES - 1 ? t.c.err : t.c.muted, fontVariant: ['tabular-nums'] }}>
          Erreurs {nm}/{MAX_MISTAKES}
        </T>
        <T mono style={{ fontWeight: '700', fontSize: 16.8, fontVariant: ['tabular-nums'] }}>{G ? fmtTime(G.elapsed) : '00:00'}</T>
        <Btn onPress={togglePause} accessibilityLabel="Pause"
          style={{ width: 32, height: 32, borderRadius: t.r.icon, backgroundColor: t.c.panel, alignItems: 'center', justifyContent: 'center', opacity: inDaily ? 0.35 : 1 }}>
          <IconPause color={t.c.ink} />
        </Btn>
      </View>
    </View>
  );
}

/* ---------- pavé numérique + outils ---------- */
export function PadCard({ oneCol, bw }: { oneCol: boolean; bw: number }) {
  const t = useTheme();
  const G = useStore(s => s.G);
  const notesMode = useStore(s => s.notesMode);
  const counts = useMemo(() => { const n = new Array(10).fill(0); G?.values.forEach(v => n[v]++); return n; }, [G?.values]);
  const inDaily = !!(G && G.daily && !G.finished);
  const clamp = (a: number, v: number, b: number) => Math.max(a, Math.min(v, b));
  const fs = oneCol
    ? (notesMode ? clamp(17.6, bw * 0.055, 25.6) : clamp(24, bw * 0.08, 35.2))
    : (notesMode ? 18.4 : 24.8);
  const padColor = notesMode ? t.c.muted : t.f.netro ? t.c.ink : t.c.accent;
  const gap = oneCol ? 4 : 8;
  return (
    <Card style={oneCol ? { paddingVertical: 10, paddingHorizontal: 8 } : undefined}>
      <View style={{ flexDirection: 'row', flexWrap: oneCol ? 'nowrap' : 'wrap', gap }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => {
          const left = 9 - counts[d];
          return (
            <Btn key={d} onPress={() => input(d)}
              hoverStyle={{ backgroundColor: t.c.btnH }}
              style={{
                ...(oneCol ? { flex: 1 } : { flexBasis: '30%', flexGrow: 1 }),
                aspectRatio: oneCol ? 0.72 : 1.3, borderRadius: oneCol && !t.f.netro ? 8 : t.r.pad, backgroundColor: t.c.btn,
                alignItems: 'center', justifyContent: 'center', opacity: counts[d] >= 9 ? 0.3 : 1
              }}>
              <T mono style={{ fontSize: fs, fontWeight: '600', color: padColor }}>{d}</T>
              <T style={{ position: 'absolute', right: oneCol ? 3 : 7, bottom: oneCol ? 2 : 4, fontSize: oneCol ? 9.3 : 9.9, color: t.c.muted, fontWeight: '600' }}>
                {left > 0 ? left : ''}
              </T>
            </Btn>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: oneCol ? 6 : 8, marginTop: oneCol ? 8 : 10 }}>
        <Tool label="Annuler" onPress={undo} icon={c => <IconUndo color={c} />} />
        <Tool label="Effacer" onPress={erase} icon={c => <IconErase color={c} />} />
        <Tool label="Notes" badge={notesMode ? 'ON' : 'OFF'} on={notesMode} onPress={toggleNotes} icon={c => <IconPencil color={c} />} />
        <Tool label="Indice" onPress={hint} dim={inDaily} icon={c => <IconBulb color={c} />} />
      </View>
    </Card>
  );
}

function Tool({ label, badge, on, dim, onPress, icon }: { label: string; badge?: string; on?: boolean; dim?: boolean; onPress: () => void; icon: (c: string) => React.ReactNode }) {
  const t = useTheme();
  const color = on ? t.c.accentInk : t.c.ink;
  return (
    <Btn onPress={onPress} hoverStyle={on ? undefined : { backgroundColor: t.c.btnH }}
      style={{ flex: 1, borderRadius: t.r.tool, backgroundColor: on ? t.c.accent : t.c.btn, paddingTop: 8, paddingBottom: 7, paddingHorizontal: 2, alignItems: 'center', gap: 3, opacity: dim ? 0.35 : 1 }}>
      {icon(color)}
      <T style={{ fontSize: 11.5, fontWeight: '600', color }}>
        {label}{badge ? <T style={{ fontSize: 9.9, color, opacity: 0.8 }}> {badge}</T> : null}
      </T>
    </Btn>
  );
}

/* ---------- carte d'indice ---------- */
export function HintCard() {
  const t = useTheme();
  const H = useStore(s => s.H);
  const sig = useStore(s => s.G?.values.join(''));
  if (!H || H.sig !== sig) return null;
  const s = H.steps[H.step], n = H.steps.length;
  const btn = { flex: 1, borderRadius: t.f.netro ? 14 : 8, padding: 8, alignItems: 'center' as const, backgroundColor: t.c.accent };
  return (
    <Card style={{ borderWidth: 2, borderColor: t.c.hintStrong }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T muted style={{ fontSize: 11.8, textTransform: 'uppercase', letterSpacing: 0.95, fontWeight: '700' }}>{n > 1 ? `Indice · étape ${H.step + 1}/${n}` : 'Indice'}</T>
        <Btn onPress={clearHint} accessibilityLabel="Fermer l'indice" style={{ paddingHorizontal: 2 }}>
          <T muted style={{ fontSize: 20.8, lineHeight: 22 }}>×</T>
        </Btn>
      </View>
      <T style={{ fontWeight: '700', marginTop: 6, marginBottom: 4 }}>{s.title}</T>
      <T style={{ fontSize: 14, lineHeight: 21 }}>{s.l1}</T>
      {H.level >= 2 ? (
        <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: t.c.thin }}>
          <T style={{ fontSize: 14, lineHeight: 21 }}>{s.l2}</T>
        </View>
      ) : null}
      {H.level < 2 || H.step < n - 1 ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {H.level < 2 ? <Btn onPress={hint} style={btn}><T style={{ color: t.c.accentInk, fontWeight: '600', fontSize: 13.1 }}>Plus de détails</T></Btn> : null}
          {H.level >= 2 && H.step < n - 1 ? <Btn onPress={hint} style={btn}><T style={{ color: t.c.accentInk, fontWeight: '600', fontSize: 13.1 }}>Étape suivante</T></Btn> : null}
        </View>
      ) : null}
    </Card>
  );
}

/* ---------- bloc-notes de la cage sélectionnée ----------
   Une note libre par cage, dans G.cageNotes (sauvegardée avec la partie, jamais envoyée au serveur). */
export function CageNoteCard() {
  const t = useTheme();
  const G = useStore(s => s.G);
  const sel = useStore(s => s.sel);
  const cageOf = useMemo(() => (G ? cageIndex(G.cages) : null), [G?.cages]);  // eslint-disable-line react-hooks/exhaustive-deps
  const k = sel >= 0 && cageOf ? cageOf[sel] : -1;
  const cg = k >= 0 && G ? G.cages[k] : null;
  const stored = (k >= 0 && G?.cageNotes?.[k]) || '';
  // la carte suit la cage sélectionnée ; pendant la frappe, le texte tapé reste tel quel (brouillon)
  const [draft, setDraft] = useState<string | null>(null);
  const focused = draft !== null;
  const text = focused ? draft : stored;
  const finished = !!G?.finished;
  const canDel = k >= 0 && !!G && !finished && !!text;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <CardTitle>Notes de la cage</CardTitle>
        {cg ? (
          <View style={{ backgroundColor: t.c.btn, borderRadius: 99, paddingVertical: 2, paddingHorizontal: 9 }}>
            <T style={{ fontSize: 11.8, fontWeight: '700', color: t.c.accent }}>Somme {cg.sum} · {cg.cells.length} case{cg.cells.length > 1 ? 's' : ''}</T>
          </View>
        ) : null}
      </View>
      <TextInput
        value={text}
        onChangeText={v => { setDraft(v); setCageNote(k, v); }}
        onFocus={() => setDraft(stored)} onBlur={() => setDraft(null)}
        editable={!!cg && !finished}
        multiline maxLength={500} spellCheck={false} autoCorrect={false}
        placeholder={cg ? 'Tes notes pour cette cage (combinaisons, pistes…)' : 'Sélectionne une case pour écrire des notes sur sa cage.'}
        placeholderTextColor={t.c.muted}
        style={{
          minHeight: 96, maxHeight: 320, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10,
          fontSize: 14, lineHeight: 20, fontFamily: t.f.body, color: t.c.ink, textAlignVertical: 'top',
          borderColor: focused ? t.c.accent : t.c.thin,
          backgroundColor: cg ? t.c.cellbg : 'transparent', borderStyle: cg ? 'solid' : 'dashed',
          ...({ outlineStyle: 'none' } as object)
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
        <Btn disabled={!canDel} onPress={() => { if (focused) setDraft(''); setCageNote(k, ''); }}
          hoverStyle={{ backgroundColor: mix(t.c.err, t.c.panel, 0.1) }}
          style={{ borderWidth: 1, borderColor: mix(t.c.err, t.c.panel, 0.45), borderRadius: t.f.netro ? 14 : 8, paddingVertical: 5, paddingHorizontal: 12, opacity: canDel ? 1 : 0.4 }}>
          <T style={{ color: t.c.err, fontWeight: '600', fontSize: 12.8 }}>Supprimer</T>
        </Btn>
      </View>
    </Card>
  );
}
