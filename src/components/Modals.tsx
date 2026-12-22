// Fenêtres centrées (pseudo / accueil, confirmation), aiguillage des feuilles et de l'écran de fin, et toast.
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';

import {
  answerConfirm, closeModal, joinOnline, nameDismiss, openTuto, toast, useStore, type Severity
} from '@/state/store';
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

/** Couleur du niveau : la couture et le bouton principal. */
function useLevel(level: Severity): { bg: string; fg: string } {
  const { c } = useTheme();
  return { info: { bg: c.info, fg: c.infoInk }, warn: { bg: c.warn, fg: c.warnInk }, danger: { bg: c.accent, fg: c.accentInk } }[level];
}

const SEAM = { inset: 8, dot: 3, step: 6 };
/** Couture : points ronds tout autour de la fenêtre, à l'intérieur du bord. En SVG comme les cages, pour le même rendu partout.
 *  Le pas est ajusté au périmètre pour que le dernier point retombe sur le premier. */
function Seam({ color }: { color: string }) {
  const t = useTheme();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const w = box.w - SEAM.dot, h = box.h - SEAM.dot, r = t.r.modal - SEAM.inset - SEAM.dot / 2;
  const around = 2 * (w + h) - 8 * r + 2 * Math.PI * r;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: SEAM.inset }}
      onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {w > 0 && h > 0 ? (
        <Svg width={box.w} height={box.h}>
          <Rect x={SEAM.dot / 2} y={SEAM.dot / 2} width={w} height={h} rx={r} fill="none" stroke={color} strokeWidth={SEAM.dot}
            strokeDasharray={[0, around / Math.round(around / SEAM.step)]} strokeLinecap="round" />
        </Svg>
      ) : null}
    </View>
  );
}

function Shell({ children, onBackdrop, level }: { children: ReactNode; onBackdrop: () => void; level: Severity }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { bg } = useLevel(level);
  return (
    <Animated.View style={{
      position: 'absolute', inset: 0, zIndex: 50,
      backgroundColor: 'rgba(10,12,20,0.45)', ...BACKDROP_IN
    }}>
      {/* clavier ouvert : la carte se centre dans la place qui reste, et défile si elle est trop haute */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={{ position: 'absolute', inset: 0 }} onPress={onBackdrop} accessibilityLabel="Fermer" />
        <View pointerEvents="box-none" style={{
          flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20,
          paddingTop: Math.max(insets.top + 4, 20), paddingBottom: 20
        }}>
          <Animated.View style={{ width: '100%', maxWidth: 360, flexShrink: 1, ...CARD_FADE_IN }}>
            <Animated.View style={{
              flexShrink: 1, backgroundColor: t.c.panel, borderRadius: t.r.modal, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', ...CARD_POP_IN
            }}>
              {/* le contenu défile à l'intérieur de la couture, jamais dessous */}
              <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1, margin: SEAM.inset + SEAM.dot + 1 }}
                contentContainerStyle={{ paddingTop: 22, paddingHorizontal: 14, paddingBottom: 14, alignItems: 'center' }}>
                {children}
              </ScrollView>
              <Seam color={bg} />
            </Animated.View>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

/** Espaces insécables : « ? », « ! » et les guillemets ne restent jamais seuls en bout de ligne. */
const nbsp = (s: string) => s.replace(/ ([?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

function Title({ children }: { children: string }) {
  return <T mono accessibilityRole="header" style={{ fontSize: 21, lineHeight: 26, fontWeight: '700', textAlign: 'center' }}>{nbsp(children)}</T>;
}
function Body({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <T style={{ fontSize: 15, lineHeight: 22, color: t.c.muted2, textAlign: 'center' }}>{children}</T>;
}

function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch', marginTop: 22 }}>{children}</View>;
}
/** Bouton de fenêtre. level : bouton principal, à la couleur du niveau ; sans : bouton gris. */
function MBtn({ label, onPress, level, disabled }: { label: string; onPress: () => void; level?: Severity; disabled?: boolean }) {
  const t = useTheme();
  const main = useLevel(level || 'info');
  const { bg, fg } = level ? main : { bg: t.c.btn, fg: t.c.ink };
  return (
    <Btn onPress={onPress} disabled={disabled} accessibilityRole="button" hoverStyle={{ opacity: 0.9 }}
      style={{ flex: 1, minHeight: 46, borderRadius: t.r.btn, padding: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.6 : 1 }}>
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
      <Shell level="info" onBackdrop={closeModal}>
        <Title>{introTitle}</Title>
        <View style={{ marginTop: 12 }}>
          <Body>Tu veux voir comment ça marche ? Un petit tutoriel animé t&apos;explique les règles du Killer Sudoku, pas à pas.</Body>
        </View>
        <Row>
          <MBtn label="Non merci" onPress={() => { closeModal(); toast('Le tutoriel reste disponible dans l\'onglet Profil'); }} />
          <MBtn level="info" label="Voir le tutoriel" onPress={() => { closeModal(); openTuto(); }} />
        </Row>
      </Shell>
    );
  }
  return (
    <Shell level="info" onBackdrop={nameDismiss}>
      <Title>Choisis ton pseudo</Title>
      <View style={{ marginTop: 12, marginBottom: 6 }}>
        <Body>Pour jouer la grille du jour et apparaître au classement. Il reste lié à {Platform.OS === 'web' ? 'ce navigateur' : 'cet appareil'}.</Body>
      </View>
      <TextInput value={name} onChangeText={setName} maxLength={16} placeholder="Ton pseudo" placeholderTextColor={t.c.muted}
        autoComplete="nickname" spellCheck={false} autoCorrect={false} autoFocus onSubmitEditing={join} accessibilityLabel="Pseudo" style={input} />
      {inviteNeeded ? (
        <TextInput value={invite} onChangeText={setInvite} maxLength={64} placeholder="Code d'invitation" placeholderTextColor={t.c.muted}
          autoComplete="off" spellCheck={false} autoCorrect={false} autoCapitalize="none" onSubmitEditing={join} accessibilityLabel="Code d'invitation" style={input} />
      ) : null}
      {err ? <T accessibilityRole="alert" style={{ color: t.c.err, fontSize: 13, lineHeight: 18, marginTop: 10, textAlign: 'center' }}>{err}</T> : null}
      <Row>
        <MBtn label="Plus tard" onPress={nameDismiss} />
        <MBtn level="info" label="C'est parti" onPress={join} disabled={joining} />
      </Row>
    </Shell>
  );
}

function ConfirmModal() {
  const o = useStore(s => s.confirm);
  if (!o) return null;
  const lines = ([] as string[]).concat(o.text || []), level = o.level || 'info';
  return (
    <Shell level={level} onBackdrop={() => answerConfirm(false)}>
      <Title>{o.title || 'Confirmer ?'}</Title>
      <View style={{ marginTop: 12, gap: 6 }}>{lines.map((l, i) => <Body key={i}>{nbsp(l)}</Body>)}</View>
      <Row>
        <MBtn label={o.cancel || 'Annuler'} onPress={() => answerConfirm(false)} />
        <MBtn level={level} label={o.ok || 'Confirmer'} onPress={() => answerConfirm(true)} />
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
