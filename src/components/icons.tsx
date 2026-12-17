// Icônes du site (traits « lucide »), redessinées avec react-native-svg.
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color: string };
const stroke = (color: string) => ({ fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export const IconHelp = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Circle cx="12" cy="12" r="10" /><Path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><Path d="M12 17h.01" />
  </Svg>
);
export const IconSettings = ({ size = 19, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <Circle cx="12" cy="12" r="3" />
  </Svg>
);
export const IconMoon = ({ size = 19, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Svg>
);
export const IconSun = ({ size = 19, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Circle cx="12" cy="12" r="4" /><Path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </Svg>
);
export const IconPause = ({ size = 16, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Rect x="6" y="4" width="4" height="16" rx="1" /><Rect x="14" y="4" width="4" height="16" rx="1" /></Svg>
);
export const IconPlay = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" /></Svg>
);
export const IconUndo = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M9 14 4 9l5-5" /><Path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Svg>
);
export const IconErase = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 21" /><Path d="M22 21H7" /><Path d="m5 11 9 9" />
  </Svg>
);
export const IconPencil = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></Svg>
);
export const IconBulb = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Path d="M9 18h6" /><Path d="M10 22h4" /><Path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
  </Svg>
);
