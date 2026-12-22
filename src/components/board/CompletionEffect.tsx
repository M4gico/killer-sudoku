import { memo, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, type SharedValue, useAnimatedProps, useSharedValue, withTiming
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { cagePathD } from '@/games/killer/game';
import { strokesFor } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { SEAM_MS, seamStrength, WAVE_MS, wavePaths, waveStroke } from './completion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

function WaveBand({ clock, d, distance, dim, color }: {
  clock: SharedValue<number>; d: string; distance: number; dim: boolean; color: string;
}) {
  const props = useAnimatedProps(() => waveStroke(clock.value, distance, dim));
  return <AnimatedPath d={d} fill="none" stroke={color} strokeLinecap="round" animatedProps={props} />;
}

interface Props {
  size: number;
  cell: number;
  cageOf: Int16Array;
  wave: Set<number>;
  seam: boolean;
}

/** Un seul chronomètre par saisie. Le calque passe au-dessus de la sélection, sous les sommes. */
export const CompletionEffect = memo(function CompletionEffect({ size, cell, cageOf, wave, seam }: Props) {
  const theme = useTheme();
  const { cage: width, cageDash } = strokesFor(theme, size);
  const color = theme.c.accent;
  const [finished, setFinished] = useState(false);
  const clock = useSharedValue(0);
  const duration = wave.size ? WAVE_MS : SEAM_MS;
  const bands = useMemo(() => wavePaths(wave, cell), [wave, cell]);
  const outline = useMemo(() => seam
    ? cagePathD(9, 9, cageOf.map(k => k === cageOf[cell] ? k : -1))
    : '', [seam, cageOf, cell]);

  useEffect(() => {
    clock.value = withTiming(duration, { duration, easing: Easing.linear }, done => {
      if (done) scheduleOnRN(setFinished, true);
    });
    return () => cancelAnimation(clock);
  }, [clock, duration]);

  const edgeProps = useAnimatedProps(() => {
    const strength = seamStrength(clock.value);
    return { strokeOpacity: strength, strokeWidth: width + 1.4 * strength };
  });

  if (finished) return null;
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', inset: 0 }}>
      <Svg width={size} height={size} viewBox="0 0 900 900">
        {Array.from(bands, ([key, band]) => <WaveBand key={key} clock={clock} color={color} {...band} />)}
        {outline ? <AnimatedPath d={outline} fill="none" stroke={color} strokeLinecap="round"
          strokeDasharray={cageDash} animatedProps={edgeProps} /> : null}
      </Svg>
    </View>
  );
});
