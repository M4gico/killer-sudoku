// Feuilles qui montent du bas de l'écran : niveaux, menu de la partie, notes de cage, réglages, compte.
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fmtTime } from '@/games/killer/game';
import { LEVEL_NAMES, LEVELS } from '@/games/killer/types';
import { API_URL } from '@/online/config';
import { goGame, goHome, playLevel } from '@/state/nav';
import {
  abandon, closeModal, deleteMyAccount, openNameModal, openTuto, restart, setOpt, setTheme, showModal, useHasProgress, useStore, type ThemeOpt
} from '@/state/store';
import { COL, useTheme } from '@/theme/useTheme';
import { IconClose } from './icons';
import { CageNotes } from './Panel';
import { Btn, Kick, RoundBtn, Seg, Soon, Switch, T } from './ui';

const SCRIM_IN = { animationName: { from: { opacity: 0 } }, animationDuration: 200, animationTimingFunction: 'ease-out' } as const;
const SHEET_IN = {
  animationName: { from: { transform: [{ translateY: 60 }], opacity: 0 }, to: { transform: [{ translateY: 0 }], opacity: 1 } },
  animationDuration: 280, animationTimingFunction: cubicBezier(0.2, 0.8, 0.2, 1)
};

function Sheet({ label, title, scrim = 0.45, gap = 8, children }: { label: string; title?: string; scrim?: number; gap?: number; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, zIndex: 50, backgroundColor: `rgba(10,12,20,${t.mode === 'dark' ? scrim + 0.2 : scrim})`, ...SCRIM_IN }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable style={{ position: 'absolute', inset: 0 }} onPress={closeModal} accessibilityLabel="Fermer" />
        <Animated.View accessibilityLabel={label} style={{
          width: '100%', maxWidth: COL, maxHeight: '92%', paddingTop: 10, backgroundColor: t.c.panel,
          borderTopLeftRadius: t.r.card, borderTopRightRadius: t.r.card, ...SHEET_IN
        }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: t.c.thin, alignSelf: 'center', marginBottom: 8 }} />
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom + 12, 28), gap }}>
            {title ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                <T mono accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700' }}>{title}</T>
                <RoundBtn label="Fermer" onPress={closeModal} flat><IconClose color={t.c.ink} /></RoundBtn>
              </View>
            ) : null}
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

/** Ligne de feuille : libellé à gauche, valeur ou chevron à droite. */
function SheetRow({ label, right, onPress, danger, disabled }: { label: string; right?: ReactNode; onPress?: () => void; danger?: boolean; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Btn onPress={onPress} disabled={disabled || !onPress} accessibilityRole="button" accessibilityLabel={label} hoverStyle={{ backgroundColor: t.c.btnH }}
      style={{ minHeight: 46, paddingHorizontal: 14, borderRadius: t.r.btn, backgroundColor: t.c.btn, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: disabled ? 0.5 : 1 }}>
      <T style={{ flex: 1, fontSize: 15, fontWeight: '600', color: danger ? t.c.err : t.c.ink }}>{label}</T>
      {typeof right === 'string' ? <T style={{ fontSize: 15, color: t.c.muted2 }}>{right}</T> : right}
    </Btn>
  );
}

/* ---------- choix du niveau ---------- */
export function LevelsSheet() {
  const t = useTheme();
  const G = useStore(s => s.G);
  const best = useStore(s => s.best);
  const progress = useHasProgress();
  const warn = G && !G.finished
    ? G.daily ? 'La grille du jour reste ouverte : son chrono continue de tourner.'
      : progress ? `Ta partie ${LEVEL_NAMES[G.level]} en cours (${fmtTime(G.elapsed)}) sera perdue.` : ''
    : '';
  return (
    <Sheet label="Choisir la difficulté" title="Nouvelle partie">
      {LEVELS.map((l, i) => (
        <Btn key={l} onPress={() => playLevel(l, true)} accessibilityRole="button" accessibilityLabel={`Nouvelle partie ${LEVEL_NAMES[l]}`} hoverStyle={{ backgroundColor: t.c.btnH }}
          style={{ height: 60, paddingHorizontal: 16, borderRadius: t.r.btn, backgroundColor: t.c.btn, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
            {[0, 1, 2, 3].map(n => <View key={n} style={{ width: 9, height: 9, backgroundColor: n <= i ? t.c.primary : t.c.off }} />)}
          </View>
          <T style={{ flex: 1, fontSize: 17, fontWeight: '700' }}>{LEVEL_NAMES[l]}</T>
          <T style={{ fontSize: 13, color: t.c.muted2 }}>record <T mono style={{ fontSize: 15, fontWeight: '700' }}>{best[l] ? fmtTime(best[l]) : '—'}</T></T>
        </Btn>
      ))}
      {warn ? <T style={{ fontSize: 13, lineHeight: 18, color: t.c.muted2, textAlign: 'center', marginTop: 4 }}>{warn}</T> : null}
    </Sheet>
  );
}

/* ---------- menu de la partie ---------- */
export function MenuSheet({ wide }: { wide: boolean }) {
  const t = useTheme();
  const G = useStore(s => s.G);
  const sel = useStore(s => s.sel);
  const live = !!G && !G.finished;
  return (
    <Sheet label="Menu de la partie" scrim={0.28} gap={6}>
      <Kick style={{ marginBottom: 2 }}>Partie</Kick>
      <SheetRow label={live ? 'Reprendre' : 'Revoir la grille'} onPress={closeModal} right={<T mono style={{ fontSize: 15, fontWeight: '500', color: t.c.muted2 }}>{G ? fmtTime(G.elapsed) : ''}</T>} />
      {/* sur grand écran, les notes sont déjà affichées à droite de la grille */}
      {live && !wide ? <SheetRow label="Notes de la cage" onPress={() => showModal('notes')} right={sel < 0 ? 'choisis une case' : '›'} /> : null}
      {G && !G.daily ? <SheetRow label="Recommencer la grille" onPress={() => { closeModal(); restart(); }} /> : null}
      <SheetRow label="Tutoriel" onPress={openTuto} />
      <SheetRow label="Réglages" onPress={() => showModal('settings')} right="›" />
      {live && !G.daily ? <SheetRow label="Abandonner" danger onPress={abandon} />
        : <SheetRow label="Quitter" onPress={() => { closeModal(); goHome(); }} right={live ? 'le chrono continue' : undefined} />}
    </Sheet>
  );
}

export function NotesSheet() {
  return <Sheet label="Notes de la cage" scrim={0.28}><CageNotes onClose={closeModal} /></Sheet>;
}

/* ---------- réglages ---------- */
export function SettingsSheet() {
  const hasGame = useStore(s => !!s.G);
  const opts = useStore(s => s.opts);
  const opt = (label: string, key: 'showErrors' | 'highlightSame' | 'autoClean' | 'colors') => (
    <Pressable onPress={() => setOpt(key, !opts[key])} accessibilityRole="switch" accessibilityState={{ checked: !!opts[key] }} accessibilityLabel={label}
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <T style={{ fontSize: 15, flexShrink: 1 }}>{label}</T><Switch on={!!opts[key]} />
    </Pressable>
  );
  const row = { minHeight: 44, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10 };
  const item = { paddingVertical: 7, paddingHorizontal: 12 };
  return (
    <Sheet label="Réglages" title="Réglages" gap={2}>
      {opt('Montrer les erreurs (vs solution)', 'showErrors')}
      {opt('Surligner les chiffres identiques', 'highlightSame')}
      {opt('Nettoyer les notes automatiquement', 'autoClean')}
      {opt('Colorer les cages', 'colors')}
      <View style={row}>
        <T style={{ fontSize: 15 }}>Thème</T>
        <Seg<ThemeOpt> items={[{ key: 'auto', label: 'Auto' }, { key: 'light', label: 'Clair' }, { key: 'dark', label: 'Sombre' }]} value={opts.theme} onChange={setTheme} itemStyle={item} />
      </View>
      {/* build debug : essai en direct sur la grille, il faut une partie ouverte */}
      {__DEV__ ? <View style={{ marginTop: 6 }}>
        <SheetRow label="Apparence de la grille" disabled={!hasGame} right={hasGame ? '›' : 'lance une partie'} onPress={() => { goGame(); showModal('selection'); }} />
      </View> : null}
    </Sheet>
  );
}

/* ---------- compte : pseudo et suppression existent, la connexion est un emplacement réservé ---------- */
export function AccountSheet() {
  const player = useStore(s => s.player);
  const deleting = useStore(s => s.deleting);
  return (
    <Sheet label="Mon compte" title="Mon compte">
      {!API_URL ? null : player
        ? <SheetRow label="Pseudo" right={player.name} />
        : <SheetRow label="Choisir un pseudo" right="›" onPress={openNameModal} />}
      <SheetRow label="Connexion" disabled right={<Soon />} />
      {API_URL && player ? (
        <>
          <SheetRow label="Supprimer mon compte" danger disabled={deleting} onPress={deleteMyAccount} />
          <T muted style={{ fontSize: 12.5, lineHeight: 17, textAlign: 'center', marginTop: 2 }}>
            Ton pseudo est lié à {Platform.OS === 'web' ? 'ce navigateur' : 'cet appareil'}. Supprimer ton compte efface aussi tous tes résultats des classements.
          </T>
        </>
      ) : null}
    </Sheet>
  );
}
