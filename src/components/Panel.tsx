// Écran de partie : barre du haut (contexte, chrono, erreurs), pavé numérique et outils, indice, notes de cage.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { cageIndex, fmtTime, MAX_MISTAKES } from '@/games/killer/game';
import { LEVEL_NAMES } from '@/games/killer/types';
import { goHome } from '@/state/nav';
import { clearHint, erase, hint, hintLess, input, setCageNote, showModal, toggleNotes, undo, unselect, useStore } from '@/state/store';
import { hairline } from '@/theme/tokens';
import { GAME_INSET, useTheme } from '@/theme/useTheme';
import { IconBack, IconBulb, IconClose, IconErase, IconMore, IconPencil, IconUndo } from './icons';
import { BigBtn, Btn, Card, Kick, RoundBtn, T } from './ui';

/** Indice affiché sur la grille actuelle (il disparaît dès qu'un chiffre change). */
export function useHint() {
  return useStore(({ H, G }) => H && H.sig === G?.values.join('') ? H : null);
}

/* ---------- barre du haut ---------- */
export function GameHeader({ width }: { width: number }) {
  const t = useTheme();
  const G = useStore(s => s.G);
  const generating = useStore(s => s.generating), genDaily = useStore(s => s.genDaily), uiLevel = useStore(s => s.uiLevel);
  const H = useHint();
  const daily = generating ? genDaily : !!G?.daily;
  const nm = generating ? 0 : G?.mistakes || 0, hints = G?.hints || 0;
  return (
    <View style={{ width, height: 64, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <RoundBtn label="Retour à l'accueil" onPress={goHome}><IconBack color={t.c.ink} /></RoundBtn>
      <View style={{ alignItems: 'center', gap: 1 }}>
        <Kick>{daily ? 'Grille du jour' : 'Partie libre'} · {LEVEL_NAMES[generating || !G ? uiLevel : G.level]}</Kick>
        <T mono accessibilityLabel="Chrono" style={{ fontSize: 25, lineHeight: 29, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{G && !generating ? fmtTime(G.elapsed) : '00:00'}</T>
        {H ? (
          <T muted style={{ fontSize: 12, lineHeight: 16 }}>{hints} indice{hints > 1 ? 's' : ''} utilisé{hints > 1 ? 's' : ''}</T>
        ) : (
          <View accessible accessibilityLabel={`Erreurs : ${nm} sur ${MAX_MISTAKES}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {Array.from({ length: MAX_MISTAKES }, (_, n) => (
              <View key={n} style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: n < nm ? t.c.err : t.c.off, backgroundColor: n < nm ? t.c.err : 'transparent' }} />
            ))}
            <T muted style={{ fontSize: 12, lineHeight: 16, marginLeft: 3 }}>erreurs</T>
          </View>
        )}
      </View>
      <RoundBtn label="Menu de la partie" onPress={() => showModal('menu')}><IconMore color={t.c.ink} /></RoundBtn>
    </View>
  );
}

/* ---------- pavé numérique + outils ---------- */
export function Pad({ width, keyH, toolH, gap }: { width: number; keyH: number; toolH: number; gap: number }) {
  const t = useTheme();
  const values = useStore(s => s.G?.values);
  const notesMode = useStore(s => s.notesMode);
  const counts = useMemo(() => { const n = new Array(10).fill(0); values?.forEach(v => n[v]++); return n; }, [values]);
  const inDaily = useStore(s => !!s.G?.daily && !s.G.finished);
  const big = Math.min(36, keyH * 0.44);
  return (
    <View style={{ width, paddingHorizontal: GAME_INSET, gap }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => {
          const left = 9 - counts[d];
          return (
            <Btn key={d} onPress={() => input(d)} hoverStyle={{ backgroundColor: t.c.btnH }}
              accessibilityRole="button" accessibilityLabel={`Chiffre ${d}, reste ${Math.max(0, left)}`}
              style={[{ flex: 1, height: keyH, borderRadius: t.r.pad, backgroundColor: t.c.panel, alignItems: 'center', justifyContent: 'center', gap: keyH > 76 ? 4 : 0, opacity: left <= 0 ? 0.3 : 1 }, hairline(t)]}>
              <T mono style={{ fontSize: notesMode ? big * 0.67 : big, lineHeight: big * 1.12, fontWeight: '600', color: notesMode ? t.c.muted2 : t.c.ink }}>{d}</T>
              <T mono style={{ fontSize: 13, lineHeight: 15, height: 15, fontWeight: '600', color: t.c.muted2 }}>{left > 0 ? left : ''}</T>
            </Btn>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Tool h={toolH} label="Annuler" onPress={undo} icon={c => <IconUndo color={c} />} />
        <Tool h={toolH} label="Effacer" onPress={erase} icon={c => <IconErase color={c} />} />
        <Tool h={toolH} label={notesMode ? 'Notes ON' : 'Notes OFF'} on={notesMode} onPress={toggleNotes} icon={c => <IconPencil color={c} />} />
        <Tool h={toolH} label="Indice" onPress={hint} dim={inDaily} icon={c => <IconBulb color={c} />} />
      </View>
    </View>
  );
}

function Tool({ label, on, dim, h, onPress, icon }: { label: string; on?: boolean; dim?: boolean; h: number; onPress: () => void; icon: (c: string) => React.ReactNode }) {
  const t = useTheme();
  const color = on ? t.c.accentInk : t.c.ink;
  return (
    <Btn onPress={onPress} hoverStyle={on ? undefined : { backgroundColor: t.c.btnH }} accessibilityRole="button" accessibilityLabel={label}
      style={{ flex: 1, height: h, borderRadius: t.r.tool, backgroundColor: on ? t.c.accent : t.c.tool, alignItems: 'center', justifyContent: 'center', gap: 3, opacity: dim ? 0.35 : 1 }}>
      {icon(color)}
      <T numberOfLines={1} style={{ fontSize: 13, lineHeight: 17, fontWeight: '600', color }}>{label}</T>
    </Btn>
  );
}

/* ---------- indice ---------- */
function HintContent({ compact = false }: { compact?: boolean }) {
  const t = useTheme();
  const H = useHint();
  if (!H) return null;
  const s = H.steps[H.step], n = H.steps.length, more = H.level >= 2, last = H.step >= n - 1;
  return (
    <>
      {!compact ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Kick style={{ color: t.c.accent }}>{n > 1 ? `Indice · étape ${H.step + 1}/${n}` : 'Indice'}</Kick>
        <RoundBtn label="Fermer l'indice" onPress={clearHint} flat size={36}><IconClose color={t.c.ink} /></RoundBtn>
      </View> : null}
      <ScrollView key={H.step} style={{ flexShrink: 1, flexGrow: 1, marginBottom: compact ? 6 : 0 }} contentContainerStyle={{ paddingBottom: 10 }}>
        <T accessibilityRole="header" style={{ fontSize: compact ? 16 : 19, lineHeight: compact ? 21 : 25, fontWeight: '700', marginTop: compact ? 0 : 6, marginBottom: 4 }}>
          {compact && n > 1 ? `${H.step + 1}/${n} · ` : ''}{s.title}
        </T>
        <T style={{ fontSize: 15, lineHeight: 22.5 }}>{s.l1}</T>
        {more ? (
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: t.c.thin }}>
            <T style={{ fontSize: 15, lineHeight: 22.5 }}>{s.l2}</T>
          </View>
        ) : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <BigBtn kind="soft" label="Compris" onPress={clearHint} style={{ flex: 1 }} />
        <BigBtn kind="accent" label={!more ? 'Plus de détails' : last ? 'Masquer le détail' : 'Étape suivante'} onPress={more && last ? hintLess : hint} style={{ flex: 1.4 }} />
      </View>
    </>
  );
}

/** Feuille d'indice (téléphone) : sous la grille, qui reste visible avec ses cases en rouge. */
export function HintSheet({ width, height, bottom }: { width: number; height: number; bottom: number }) {
  const t = useTheme();
  const open = !!useHint();
  useEffect(() => { if (open) unselect(); }, [open]);   // la case sélectionnée masquerait la couleur de l'indice
  if (!open) return null;
  const compact = height - bottom < 220;
  return (
    <View accessibilityLabel="Indice" style={{
      position: 'absolute', bottom: 0, alignSelf: 'center', width, height, paddingTop: 10, paddingHorizontal: 18, paddingBottom: Math.max(bottom, 16),
      backgroundColor: t.c.panel, borderTopLeftRadius: t.r.card, borderTopRightRadius: t.r.card,
      boxShadow: `0 -1px 0 ${t.c.hintStrong}, 0 -12px 30px rgba(0,0,0,0.08)`
    }}>
      {compact ? null : <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: t.c.thin, alignSelf: 'center', marginBottom: 10 }} />}
      <HintContent compact={compact} />
    </View>
  );
}

/** Volet d'indice (grand écran) : à droite de la grille. */
export function HintCard() {
  const t = useTheme();
  const open = !!useHint();
  if (!open) return null;
  return <Card style={{ maxHeight: 380, paddingHorizontal: 18, borderWidth: 1, borderColor: t.c.hintStrong }}><HintContent /></Card>;
}

/* ---------- bloc-notes de la cage sélectionnée ----------
   Une note libre par cage, dans G.cageNotes (sauvegardée avec la partie, jamais envoyée au serveur). */
export function CageNotes({ onClose }: { onClose?: () => void }) {
  const t = useTheme();
  const G = useStore(s => s.G);
  const sel = useStore(s => s.sel);
  const cageOf = useMemo(() => (G ? cageIndex(G.cages) : null), [G?.cages]);  // eslint-disable-line react-hooks/exhaustive-deps
  const k = sel >= 0 && cageOf ? cageOf[sel] : -1;
  const cg = k >= 0 && G ? G.cages[k] : null;
  const stored = (k >= 0 && G?.cageNotes?.[k]) || '';
  // le bloc suit la cage sélectionnée ; pendant la frappe, le texte tapé reste tel quel (brouillon). Le brouillon retient
  // sa cage : sur tablette, toucher une autre case ne ferme pas le clavier, et la frappe continue dans l'autre note.
  const [draft, setDraft] = useState<{ k: number; text: string } | null>(null);
  const focused = draft !== null;
  const text = draft?.k === k ? draft.text : stored;
  const finished = !!G?.finished;
  const canDel = k >= 0 && !!G && !finished && !!text;
  const del = () => { if (focused) setDraft({ k, text: '' }); setCageNote(k, ''); };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24 }}>
        <Kick>Notes de la cage</Kick>
        {cg ? (
          <View style={{ backgroundColor: t.c.btn, borderRadius: 99, paddingVertical: 3, paddingHorizontal: 10 }}>
            <T style={{ fontSize: 12, lineHeight: 16, fontWeight: '700', color: t.c.accent }}>Somme {cg.sum} · {cg.cells.length} case{cg.cells.length > 1 ? 's' : ''}</T>
          </View>
        ) : null}
      </View>
      <T muted style={{ fontSize: 12.5, lineHeight: 17 }}>
        {cg ? 'Combinaisons, pistes… gardé avec la partie, jamais envoyé.' : 'Sélectionne une case pour écrire des notes sur sa cage.'}
      </T>
      <TextInput
        value={text}
        onChangeText={v => { setDraft({ k, text: v }); setCageNote(k, v); }}
        onFocus={() => setDraft({ k, text: stored })} onBlur={() => setDraft(null)}
        editable={!!cg && !finished} accessibilityLabel="Notes de la cage"
        multiline maxLength={500} spellCheck={false} autoCorrect={false}
        style={{
          height: 140, borderWidth: 1, borderRadius: t.r.btn, paddingVertical: 10, paddingHorizontal: 12,
          fontSize: 16, lineHeight: 22, fontFamily: t.f.body, color: t.c.ink, textAlignVertical: 'top',
          borderColor: focused ? t.c.accent : t.c.thin,
          backgroundColor: cg ? t.c.cellbg : 'transparent', borderStyle: cg ? 'solid' : 'dashed',
          ...({ outlineStyle: 'none' } as object)
        }}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <BigBtn kind="soft" height={46} label="Supprimer" disabled={!canDel} onPress={del} style={{ flex: 1 }} textStyle={{ color: t.c.err }} />
        {onClose ? <BigBtn height={46} label="Fermer" onPress={onClose} style={{ flex: 2 }} /> : null}
      </View>
    </View>
  );
}
