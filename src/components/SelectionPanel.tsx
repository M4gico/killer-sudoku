// Réglages d'essai de la grille (sélection, chiffres, espaces, thème), sous la grille (ou à sa droite sur grand écran) : elle reste visible et
// jouable pendant les essais. Build debug seulement ; les valeurs retenues sont dans src/theme/selection.ts.
import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, View, type GestureResponderEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { closeModal, select, setSelStyle, setTheme, useStore, type ThemeOpt } from '@/state/store';
import { SEL_CURVES } from '@/theme/selection';
import { useSelStyle, useTheme } from '@/theme/useTheme';
import { IconClose } from './icons';
import { Btn, Card, RoundBtn, Seg, T } from './ui';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <T style={{ fontSize: 14.5, width: 112 }}>{label}</T>{children}
    </View>
  );
}

const KNOB = 22;
/** Curseur à pas fixe : glisser, ou toucher la piste. */
function Slider({ label, value, min, max, step, unit = '', text, onChange, onHold }: {
  label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void;
  /** texte affiché à la place de la valeur ; onHold : doigt posé puis levé */
  text?: string; onHold?: (held: boolean) => void;
}) {
  const t = useTheme();
  const width = useRef(0), left = useRef(0);
  const pick = (v: number) => {
    const next = Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step));
    if (next !== value) onChange(next);
  };
  const at = (pageX: number) => { if (width.current > KNOB) pick(min + (pageX - left.current - KNOB / 2) / (width.current - KNOB) * (max - min)); };
  const grant = (e: GestureResponderEvent) => { left.current = e.nativeEvent.pageX - e.nativeEvent.locationX; onHold?.(true); at(e.nativeEvent.pageX); };
  const p = (value - min) / (max - min);
  return (
    <Row label={label}>
      <View
        accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value, text: text ?? `${value} ${unit}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={e => pick(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}
        onLayout={e => { width.current = e.nativeEvent.layout.width; }}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={grant} onResponderMove={e => at(e.nativeEvent.pageX)}
        onResponderRelease={() => onHold?.(false)} onResponderTerminate={() => onHold?.(false)}
        style={{ flex: 1, height: 40, justifyContent: 'center', ...({ cursor: 'pointer', touchAction: 'none' } as object) }}>
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: t.c.thin, marginHorizontal: KNOB / 2 }}>
          <View style={{ width: `${p * 100}%`, height: 4, borderRadius: 2, backgroundColor: t.c.ink }} />
          <View style={{ position: 'absolute', top: 2 - KNOB / 2, left: `${p * 100}%`, marginLeft: -KNOB / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: t.c.ink, borderWidth: 3, borderColor: t.c.panel }} />
        </View>
      </View>
      <T mono style={{ width: 62, textAlign: 'right', fontSize: 14, fontWeight: '600' }}>{text ?? `${value} ${unit}`}</T>
    </Row>
  );
}

function Controls() {
  const t = useTheme();
  const s = useSelStyle();
  const theme = useStore(st => st.opts.theme);
  const reduced = useReducedMotion();
  const item = { paddingVertical: 7, paddingHorizontal: 14 };
  return (
    <>
      <Row label="Thème">
        <Seg<ThemeOpt> items={[{ key: 'auto', label: 'Auto' }, { key: 'light', label: 'Clair' }, { key: 'dark', label: 'Sombre' }]} value={theme} onChange={setTheme} itemStyle={item} />
      </Row>
      <Slider label="Taille chiffres" value={s.digit} min={40} max={90} step={1} unit="%" onChange={digit => setSelStyle({ digit })} />
      <Slider label="Graisse départ" value={s.given} min={100} max={900} step={100} onChange={given => setSelStyle({ given })} />
      <Slider label="Graisse joueur" value={s.user} min={100} max={900} step={100} onChange={user => setSelStyle({ user })} />
      <Row label="Sélection">
        <Seg items={[{ key: 'inverse', label: 'Inversée' }, { key: 'red', label: 'Rouge' }]} value={s.color} onChange={color => setSelStyle({ color })} itemStyle={item} />
      </Row>
      <Slider label="Transparence" value={s.transparency} min={0} max={90} step={5} unit="%" onChange={transparency => setSelStyle({ transparency })} />
      <Row label="Apparition">
        <Seg items={[{ key: 'fade', label: 'Fondu' }, { key: 'raw', label: 'Directe' }]} value={s.fade ? 'fade' : 'raw'} onChange={k => setSelStyle({ fade: k === 'fade' })} itemStyle={item} />
      </Row>
      {s.fade ? (
        <>
          <Slider label="Durée" value={s.ms} min={50} max={1000} step={10} unit="ms" onChange={ms => setSelStyle({ ms })} />
          <View accessibilityRole="radiogroup" accessibilityLabel="Courbe du fondu" style={{ flexDirection: 'row', gap: 6 }}>
            {SEL_CURVES.map(({ key, label, pts: [x1, y1, x2, y2] }) => {
              const on = key === s.curve, ink = on ? t.c.primaryInk : t.c.ink;
              return (
                <Btn key={key} onPress={() => setSelStyle({ curve: key })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`Courbe ${label}`}
                  style={{ flex: 1, height: 56, borderRadius: t.r.btn, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: on ? t.c.primary : t.c.btn }}>
                  <Svg width={28} height={22} viewBox="-2 -2 34 26">
                    <Path d={`M0 22C${x1 * 30} ${22 - y1 * 22} ${x2 * 30} ${22 - y2 * 22} 30 0`} stroke={ink} strokeWidth={2.4} strokeLinecap="round" fill="none" />
                  </Svg>
                  <T numberOfLines={1} style={{ fontSize: 11.5, lineHeight: 15, fontWeight: '600', color: ink }}>{label}</T>
                </Btn>
              );
            })}
          </View>
          {reduced ? <T muted style={{ fontSize: 12.5, lineHeight: 17, marginTop: 4 }}>Les animations sont réduites dans les réglages du système : le fondu ne se verra pas ici.</T> : null}
        </>
      ) : null}
      <Btn onPress={() => setSelStyle(null)} accessibilityRole="button" hoverStyle={{ backgroundColor: t.c.btnH }}
        style={{ height: 44, marginTop: 8, borderRadius: t.r.btn, backgroundColor: t.c.btn, alignItems: 'center', justifyContent: 'center' }}>
        <T style={{ fontSize: 14.5, fontWeight: '600' }}>Valeurs retenues</T>
      </Btn>
    </>
  );
}

/**
 * height : place libre sous la grille ; null sur grand écran (carte dans le volet de droite).
 * auto : espace entre sections choisi par l'app. peek : curseur d'espace tenu, le panneau s'efface et seule la valeur reste affichée.
 */
export function SelectionPanel({ width, height, bottom, auto, peek, onPeek }: {
  width: number; height: number | null; bottom: number; auto: number; peek: boolean; onPeek: (on: boolean) => void;
}) {
  const t = useTheme();
  const { space } = useSelStyle();
  useEffect(() => {
    if (useStore.getState().sel < 0) select(40);   // quelque chose à regarder tout de suite
    return () => { onPeek(false); if (useStore.getState().modal === 'selection') closeModal(); };   // panneau fermé ou écran quitté
  }, [onPeek]);
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1 }}>
        <T mono accessibilityRole="header" style={{ fontSize: 16, lineHeight: 21, fontWeight: '700' }}>Apparence de la grille</T>
        <T muted style={{ fontSize: 12.5, lineHeight: 16 }}>Change de case pour voir l&apos;effet.</T>
      </View>
      <RoundBtn label="Fermer" onPress={closeModal} flat size={36}><IconClose color={t.c.ink} /></RoundBtn>
    </View>
  );
  const spacing = (
    <Slider label="Espace sections" value={space ?? auto} text={space === null ? 'auto' : undefined} min={0} max={40} step={1} unit="px"
      onChange={v => setSelStyle({ space: v })} onHold={height === null ? undefined : onPeek} />
  );
  if (height === null) return <Card style={{ gap: 2 }}>{head}{spacing}<Controls /></Card>;
  const hidden = { opacity: peek ? 0 : 1 };
  return (
    <View accessibilityLabel="Réglages de la grille" style={{
      position: 'absolute', bottom: 0, alignSelf: 'center', width, height, paddingTop: 12,
      ...(peek ? null : { backgroundColor: t.c.panel, boxShadow: '0 -12px 30px rgba(0,0,0,0.08)' }),
      borderTopLeftRadius: t.r.card, borderTopRightRadius: t.r.card
    }}>
      {peek ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: -140, alignSelf: 'center', backgroundColor: t.c.accent, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 }}>
          <T mono style={{ fontSize: 18, fontWeight: '700', color: t.c.accentInk }}>{space ?? auto} px</T>
        </View>
      ) : null}
      <View style={[{ paddingHorizontal: 16, paddingBottom: 4 }, hidden]}>{head}</View>
      <ScrollView bounces={false} scrollEnabled={!peek} style={[{ flex: 1 }, hidden]} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(bottom, 16) }}>{spacing}<Controls /></ScrollView>
    </View>
  );
}
