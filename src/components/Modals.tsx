// Fenêtres (victoire, défaite, pseudo / accueil, confirmation, réglages) et toast, comme sur le site.
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import Animated, {
  Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming, type EntryExitAnimationFunction
} from 'react-native-reanimated';

import {
  answerConfirm, closeModal, deleteMyAccount, joinOnline, nameDismiss, newGame, openTuto, restart, setOpt, setStyle,
  setTheme, toast, useStore, type ThemeOpt
} from '@/state/store';
import { API_URL } from '@/online/config';
import type { StyleName } from '@/theme/tokens';
import { mix } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Btn, Seg, Switch, T } from './ui';

// Apparition des fenêtres : échelle 0,92 → 1 sur une courbe easeInOutBack (c2 = 1,70158 × 1,525, comme easings.net).
// Partir de 0,92 et non de 0 garde le dépassement à moins de 1 % : on sent la courbe sans rebond marqué.
// L'opacité suit une courbe douce à part, plus courte, pour ne pas hériter du recul de la courbe « back ».
const popIn: EntryExitAnimationFunction = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.92 }] },
    animations: {
      opacity: withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
      transform: [{ scale: withTiming(1, { duration: 360, easing: Easing.inOut(Easing.back(1.70158 * 1.525)) }) }]
    }
  };
};

function Shell({ children, onBackdrop, width = 380, align = 'center', blur }: { children: ReactNode; onBackdrop: () => void; width?: number; align?: 'center' | 'left'; blur?: boolean }) {
  const t = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(150)} style={{
      position: 'absolute', inset: 0, zIndex: 50, alignItems: 'center', justifyContent: 'center', padding: 20,
      backgroundColor: 'rgba(10,12,20,0.45)', ...(blur ? ({ backdropFilter: 'blur(3px)' } as object) : {})
    }}>
      <Pressable style={{ position: 'absolute', inset: 0 }} onPress={onBackdrop} accessibilityLabel="Fermer" />
      <Animated.View entering={popIn} style={{
        backgroundColor: t.c.panel, borderRadius: t.r.modal, paddingTop: 26, paddingHorizontal: 26, paddingBottom: 20,
        width: '100%', maxWidth: width, alignItems: align === 'center' ? 'center' : 'stretch',
        boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
      }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

function H2({ children, size = 25.6 }: { children: ReactNode; size?: number }) {
  return <T mono style={{ fontSize: size, fontWeight: '700', marginBottom: 4, textAlign: 'center' }}>{children}</T>;
}

function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>{children}</View>;
}
function MBtn({ label, onPress, primary, danger, disabled }: { label: string; onPress: () => void; primary?: boolean; danger?: boolean; disabled?: boolean }) {
  const t = useTheme();
  const bg = primary ? (danger ? t.c.err : t.c.accent) : t.c.btn;
  const fg = primary ? (danger ? '#fff' : t.c.accentInk) : t.c.ink;
  return (
    <Btn onPress={onPress} disabled={disabled} style={{ flex: 1, borderRadius: t.f.netro ? 14 : 10, padding: 11, alignItems: 'center', backgroundColor: bg, opacity: disabled ? 0.6 : 1 }}>
      <T style={{ fontWeight: '600', color: fg, textAlign: 'center' }}>{label}</T>
    </Btn>
  );
}

function Stats({ items }: { items: [string, string][] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginVertical: 18, alignSelf: 'stretch' }}>
      {items.map(([b, s]) => (
        <View key={s} style={{ flex: 1, backgroundColor: t.c.btn, borderRadius: t.f.netro ? 14 : 10, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center' }}>
          <T style={{ fontSize: 17.6, fontWeight: '700' }}>{b}</T>
          <T muted style={{ fontSize: 11.5 }}>{s}</T>
        </View>
      ))}
    </View>
  );
}

function WinModal() {
  const w = useStore(s => s.win);
  return (
    <Shell onBackdrop={closeModal}>
      <T style={{ fontSize: 38.4 }}>🎉</T>
      <H2>Bravo !</H2>
      <T muted style={{ fontSize: 13.8, textAlign: 'center' }}>{w.text}</T>
      <Stats items={[[w.time, 'Temps'], [w.best, w.bestLabel], [w.hints, w.hintsLabel]]} />
      <Row><MBtn label="Fermer" onPress={closeModal} /><MBtn primary label="Nouvelle partie" onPress={() => newGame()} /></Row>
    </Shell>
  );
}

function LoseModal() {
  const l = useStore(s => s.lose);
  return (
    <Shell onBackdrop={closeModal}>
      <T style={{ fontSize: 38.4 }}>💥</T>
      <H2>Partie perdue</H2>
      <T muted style={{ fontSize: 13.8, textAlign: 'center' }}>{l.text}</T>
      <Stats items={[[l.time, 'Temps'], [l.progress, 'Grille complétée']]} />
      <Row>
        {l.retry ? <MBtn label="Recommencer la grille" onPress={restart} /> : null}
        <MBtn primary label="Nouvelle partie" onPress={() => newGame()} />
      </Row>
    </Shell>
  );
}

function NameModal() {
  const t = useTheme();
  const step = useStore(s => s.nameStep);
  const introTitle = useStore(s => s.introTitle);
  const err = useStore(s => s.nameErr);
  const joining = useStore(s => s.joining);
  const inviteNeeded = useStore(s => s.inviteNeeded);
  const [name, setName] = useState('');
  const [invite, setInvite] = useState('');
  const input = {
    alignSelf: 'stretch' as const, marginTop: 8, borderWidth: 1, borderColor: t.c.thin, borderRadius: t.f.netro ? 14 : 10,
    paddingVertical: 11, paddingHorizontal: 12, fontSize: 16, backgroundColor: t.c.cellbg, color: t.c.ink, textAlign: 'center' as const,
    fontFamily: t.f.body
  };
  const join = () => joinOnline(name, invite);
  if (step === 'intro') {
    return (
      <Shell onBackdrop={closeModal}>
        <T style={{ fontSize: 35.2 }}>👋</T>
        <H2>{introTitle}</H2>
        <T muted style={{ fontSize: 13.8, lineHeight: 20, textAlign: 'center', marginTop: 6, marginBottom: 6 }}>
          Tu veux voir comment ça marche ? Un petit tutoriel animé t&apos;explique les règles du Killer Sudoku, pas à pas.
        </T>
        <Row>
          <MBtn label="Non merci" onPress={() => { closeModal(); toast('Le tutoriel reste disponible avec le bouton « Tutoriel » en haut'); }} />
          <MBtn primary label="Voir le tutoriel" onPress={() => { closeModal(); openTuto(); }} />
        </Row>
      </Shell>
    );
  }
  return (
    <Shell onBackdrop={nameDismiss}>
      <T style={{ fontSize: 35.2 }}>🏆</T>
      <H2>Choisis ton pseudo</H2>
      <T muted style={{ fontSize: 13.8, lineHeight: 20, textAlign: 'center', marginTop: 6 }}>
        Pour jouer la grille du jour et apparaître au classement. Il reste lié à {Platform.OS === 'web' ? 'ce navigateur' : 'cet appareil'}.
      </T>
      <TextInput value={name} onChangeText={setName} maxLength={16} placeholder="Ton pseudo" placeholderTextColor={t.c.muted}
        autoComplete="nickname" spellCheck={false} autoCorrect={false} autoFocus onSubmitEditing={join} accessibilityLabel="Pseudo" style={input} />
      {inviteNeeded ? (
        <TextInput value={invite} onChangeText={setInvite} maxLength={64} placeholder="Code d'invitation" placeholderTextColor={t.c.muted}
          autoComplete="off" spellCheck={false} autoCorrect={false} autoCapitalize="none" onSubmitEditing={join} accessibilityLabel="Code d'invitation" style={input} />
      ) : null}
      <T style={{ color: t.c.err, fontSize: 13.1, marginTop: 8, marginBottom: 4, minHeight: 18 }}>{err}</T>
      <Row>
        <MBtn label="Plus tard" onPress={nameDismiss} />
        <MBtn primary label="C'est parti" onPress={join} disabled={joining} />
      </Row>
    </Shell>
  );
}

function ConfirmModal() {
  const t = useTheme();
  const o = useStore(s => s.confirm);
  if (!o) return null;
  const lines = ([] as string[]).concat(o.text || []);
  return (
    <Shell onBackdrop={() => answerConfirm(false)} width={360} blur>
      <View style={{ width: 56, height: 56, marginBottom: 10, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: mix(o.danger ? t.c.err : t.c.accent, t.c.panel, 0.14) }}>
        <T style={{ fontSize: 27.2 }}>{o.icon || '❓'}</T>
      </View>
      <H2 size={20.8}>{o.title || 'Confirmer ?'}</H2>
      <View style={{ marginTop: 8, marginBottom: 18 }}>
        {lines.map((l, i) => <T key={i} muted style={{ fontSize: 14.4, lineHeight: 21.6, marginBottom: 4, textAlign: 'center' }}>{l}</T>)}
      </View>
      <Row>
        <MBtn label={o.cancel || 'Annuler'} onPress={() => answerConfirm(false)} />
        <MBtn primary danger={o.danger} label={o.ok || 'Confirmer'} onPress={() => answerConfirm(true)} />
      </Row>
    </Shell>
  );
}

function SettingsModal() {
  const t = useTheme();
  const opts = useStore(s => s.opts);
  const player = useStore(s => s.player);
  const deleting = useStore(s => s.deleting);
  const opt = (label: string, key: 'showErrors' | 'highlightSame' | 'autoClean' | 'colors') => (
    <Pressable onPress={() => setOpt(key, !opts[key])} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 5 }}>
      <T style={{ fontSize: 14, flexShrink: 1 }}>{label}</T><Switch on={!!opts[key]} />
    </Pressable>
  );
  const rowS = { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10, paddingVertical: 5 };
  return (
    <Shell onBackdrop={closeModal} width={420} align="left">
      <View style={{ marginBottom: 14 }}><H2>Réglages</H2></View>
      {opt('Montrer les erreurs (vs solution)', 'showErrors')}
      {opt('Surligner les chiffres identiques', 'highlightSame')}
      {opt('Nettoyer les notes automatiquement', 'autoClean')}
      {opt('Colorer les cages', 'colors')}
      <View style={rowS}>
        <T style={{ fontSize: 14 }}>Thème</T>
        <Seg<ThemeOpt> items={[{ key: 'auto', label: 'Auto' }, { key: 'light', label: 'Clair' }, { key: 'dark', label: 'Sombre' }]} value={opts.theme} onChange={setTheme} />
      </View>
      <View style={rowS}>
        <T style={{ fontSize: 14 }}>Style</T>
        <Seg<StyleName> items={[{ key: 'netro', label: 'Netro' }, { key: 'classique', label: 'Classique' }]} value={opts.style === 'classique' ? 'classique' : 'netro'} onChange={setStyle} />
      </View>
      {API_URL && player ? (
        <View style={{ marginBottom: 16, paddingTop: 4, borderTopWidth: 1, borderTopColor: t.c.thin, marginTop: 10 }}>
          <T mono style={{ marginTop: 16, marginBottom: 6, fontSize: 12.8, textTransform: 'uppercase', letterSpacing: 1.3, color: t.c.muted, fontWeight: '700' }}>Mon compte</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <T style={{ fontSize: 14, flexShrink: 1 }}>Pseudo : <T style={{ fontSize: 14, fontWeight: '700' }}>{player.name}</T></T>
            <Btn onPress={deleteMyAccount} disabled={deleting} hoverStyle={{ backgroundColor: mix(t.c.err, t.c.panel, 0.1) }}
              style={{ borderWidth: 1, borderColor: mix(t.c.err, t.c.panel, 0.45), borderRadius: t.f.netro ? 14 : 8, paddingVertical: 7, paddingHorizontal: 12, opacity: deleting ? 0.5 : 1 }}>
              <T style={{ color: t.c.err, fontWeight: '600', fontSize: 13.1 }}>Supprimer mon compte</T>
            </Btn>
          </View>
          <T muted style={{ marginTop: 6, fontSize: 12.5 }}>Efface ton pseudo et tous tes résultats des classements. Irréversible.</T>
        </View>
      ) : null}
      <View style={{ marginTop: 16 }}><Row><MBtn primary label="Fermer" onPress={closeModal} /></Row></View>
    </Shell>
  );
}

export function Modals() {
  const modal = useStore(s => s.modal);
  switch (modal) {
    case 'win': return <WinModal />;
    case 'lose': return <LoseModal />;
    case 'name': return <NameModal />;
    case 'confirm': return <ConfirmModal />;
    case 'settings': return <SettingsModal />;
    default: return null;
  }
}

export function Toast() {
  const t = useTheme();
  const toastS = useStore(s => s.toast);
  const v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(toastS.show ? 1 : 0, { duration: 200 }); }, [toastS.show, toastS.n, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 20 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 24, zIndex: 60, alignItems: 'center', paddingHorizontal: 16 }}>
      <Animated.View style={[{ backgroundColor: t.c.ink, paddingVertical: 10, paddingHorizontal: 16, borderRadius: t.f.netro ? 22 : 10 }, a]}>
        <T style={{ color: t.c.bg, fontSize: 14.4, fontWeight: '600', textAlign: 'center' }}>{toastS.msg}</T>
      </Animated.View>
    </View>
  );
}
