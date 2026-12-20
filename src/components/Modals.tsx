// Fenêtres centrées (pseudo / accueil, confirmation), aiguillage des feuilles et de l'écran de fin, et toast.
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  answerConfirm, closeModal, joinOnline, nameDismiss, openTuto, toast, useStore
} from '@/state/store';
import { mix } from '@/theme/tokens';
import { useTheme, WIDE } from '@/theme/useTheme';
import { EndScreen } from './End';
import { AccountSheet, LevelsSheet, MenuSheet, NotesSheet, SettingsSheet } from './Sheets';
import { Btn, T } from './ui';

// Apparition des fenêtres en animations CSS Reanimated 4 (jouées au montage, identiques sur web et mobile).
// Pas d'`entering` perso : sur le web, Reanimated n'y accepte que ses animations prédéfinies.
// Fond : fondu court et doux. Carte : monte de 14 px et passe de 0,9 à 1 sur une courbe easeOutBack
// (dépassement d'environ 10 % de la course, soit une échelle max ≈ 1,01) : un léger rebond, sans ressort.
// L'opacité est sur une vue à part, avec une courbe sans dépassement, et arrive à 1 avant la fin du mouvement.
const BACKDROP_IN = { animationName: { from: { opacity: 0 } }, animationDuration: 220, animationTimingFunction: 'ease-out' } as const;
const CARD_FADE_IN = { animationName: { from: { opacity: 0 } }, animationDuration: 240, animationTimingFunction: cubicBezier(0.25, 0.1, 0.25, 1) };
const CARD_POP_IN = {
  animationName: { from: { transform: [{ translateY: 14 }, { scale: 0.9 }] }, to: { transform: [{ translateY: 0 }, { scale: 1 }] } },
  animationDuration: 460, animationTimingFunction: cubicBezier(0.34, 1.56, 0.64, 1)
};

function Shell({ children, onBackdrop, width = 380, align = 'center', blur }: { children: ReactNode; onBackdrop: () => void; width?: number; align?: 'center' | 'left'; blur?: boolean }) {
  const t = useTheme();
  return (
    <Animated.View style={{
      position: 'absolute', inset: 0, zIndex: 50, alignItems: 'center', justifyContent: 'center', padding: 20,
      backgroundColor: 'rgba(10,12,20,0.45)', ...(blur ? ({ backdropFilter: 'blur(3px)' } as object) : {}),
      ...BACKDROP_IN
    }}>
      <Pressable style={{ position: 'absolute', inset: 0 }} onPress={onBackdrop} accessibilityLabel="Fermer" />
      <Animated.View style={{ width: '100%', maxWidth: width, ...CARD_FADE_IN }}>
        <Animated.View style={{
          backgroundColor: t.c.panel, borderRadius: t.r.modal, paddingTop: 26, paddingHorizontal: 26, paddingBottom: 20,
          alignItems: align === 'center' ? 'center' : 'stretch', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          ...CARD_POP_IN
        }}>
          {children}
        </Animated.View>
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
    <Btn onPress={onPress} disabled={disabled} style={{ flex: 1, borderRadius: t.r.btn, padding: 11, alignItems: 'center', backgroundColor: bg, opacity: disabled ? 0.6 : 1 }}>
      <T style={{ fontWeight: '600', color: fg, textAlign: 'center' }}>{label}</T>
    </Btn>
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
    alignSelf: 'stretch' as const, marginTop: 8, borderWidth: 1, borderColor: t.c.thin, borderRadius: t.r.btn,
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

export function Modals() {
  const modal = useStore(s => s.modal);
  const { width } = useWindowDimensions();
  switch (modal) {
    case 'end': return <EndScreen />;
    case 'levels': return <LevelsSheet />;
    case 'menu': return <MenuSheet wide={width >= WIDE} />;
    case 'notes': return <NotesSheet />;
    case 'settings': return <SettingsSheet />;
    case 'account': return <AccountSheet />;
    case 'name': return <NameModal />;
    case 'confirm': return <ConfirmModal />;
    default: return null;
  }
}

export function Toast() {
  const t = useTheme();
  const toastS = useStore(s => s.toast);
  const insets = useSafeAreaInsets();
  const v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(toastS.show ? 1 : 0, { duration: 200 }); }, [toastS.show, toastS.n, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 20 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 96, zIndex: 60, alignItems: 'center', paddingHorizontal: 16 }}>
      <Animated.View style={[{ backgroundColor: t.c.ink, paddingVertical: 10, paddingHorizontal: 16, borderRadius: t.r.card }, a]}>
        <T style={{ color: t.c.bg, fontSize: 14.4, fontWeight: '600', textAlign: 'center' }}>{toastS.msg}</T>
      </Animated.View>
    </View>
  );
}
