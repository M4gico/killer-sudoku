// Icônes au trait de l'app, dessinées avec react-native-svg.
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color: string };
const stroke = (color: string, w = 2) => ({ fill: 'none', stroke: color, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export const IconGear = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Path d="M10.3 2.5h3.4l.6 2.8 1.9 1.1 2.7-.9 1.7 2.9-2.1 1.9v2.4l2.1 1.9-1.7 2.9-2.7-.9-1.9 1.1-.6 2.8h-3.4l-.6-2.8-1.9-1.1-2.7.9-1.7-2.9 2.1-1.9v-2.4L3.4 8.4l1.7-2.9 2.7.9 1.9-1.1z" /><Circle cx="12" cy="11.5" r="3" />
  </Svg>
);
export const IconPlay = ({ size = 14, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M7 4.5v15l12.5-7.5z" /></Svg>
);
export const IconTimer = ({ size = 17, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Circle cx="12" cy="14" r="8" /><Path d="M10 2h4m-2 0v3m6 3 2-2m-8 4v4l3 2" />
  </Svg>
);
export const IconBack = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M15 5l-7 7 7 7" /></Svg>
);
export const IconMore = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Circle cx="5" cy="12" r="1.8" /><Circle cx="12" cy="12" r="1.8" /><Circle cx="19" cy="12" r="1.8" /></Svg>
);
export const IconClose = ({ size = 16, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color, 2.2)}><Path d="M6 6l12 12M18 6L6 18" /></Svg>
);
export const IconShare = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></Svg>
);
export const IconUndo = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M9 14L4 9l5-5" /><Path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Svg>
);
export const IconErase = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Path d="M20 20H9L4 15l9.5-9.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19" />
  </Svg>
);
export const IconBackspace = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M9 5h11a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H9l-6.5-7zM12 9.5l5 5m0-5-5 5" /></Svg>
);
export const IconSpace = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M4 11v4h16v-4" /></Svg>
);
export const IconReturn = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M19 6v7H5m4-4-4 4 4 4" /></Svg>
);
export const IconPencil = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M4 20h4L19 9l-4-4L4 16z" /></Svg>
);
export const IconBulb = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}>
    <Path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
  </Svg>
);
/* onglets */
export const IconGrid = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
    <Rect x="3.5" y="3.5" width="17" height="17" rx="2" /><Path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" />
  </Svg>
);
export const IconBars = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Path d="M5 20v-6M12 20V5M19 20v-9" /></Svg>
);
export const IconUser = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke(color)}><Circle cx="12" cy="8.5" r="4" /><Path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5" /></Svg>
);
