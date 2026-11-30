/**
 * Color tokens — Al-Masjid Al-Kabeer design system.
 *
 * 60 / 30 / 10:
 *  - 60%: background / surface neutrals
 *  - 30%: sage greens (structure, navigation, selection)
 *  - 10%: slate blue (progress, now-playing, active indicators)
 *
 * Legacy keys (accent, card, gold, tabBar*, …) are kept so every screen keeps
 * compiling; they are mapped onto the new semantic roles.
 */
export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSecondary: string;
  primary: string;
  primaryLight: string;
  primaryDark: string;
  accent: string;
  accentLight: string;
  text: string;
  textMuted: string;
  textInverse: string;
  border: string;
  borderLight: string;
  card: string;
  cardHighlight: string;
  patternFill: string;
  patternOpacity: number;
  danger: string;
  warning: string;
  success: string;
  gold: string;
  tabBarBackground: string;
  tabBarBorder: string;
  tabBarActive: string;
  tabBarInactive: string;

  // ── New semantic tokens ──
  /** Pale sage fill: selected tab pill, chips, light covers. */
  sageSoft: string;
  /** Very subtle sage wash: now-playing row, hover/press fill. */
  sageWash: string;
  /** Misty blue fill behind blue accents. */
  blueSoft: string;
  /** Slate blue for progress bars and indicators (not for small text). */
  blue: string;
  /** Slate blue dark enough for text (4.5:1 on surface). */
  blueText: string;
  /** Tertiary text / disabled labels. */
  textFaint: string;
  /** Soft fill behind destructive actions. */
  dangerSoft: string;
  /** Text on dangerSoft. */
  dangerText: string;
  /** Floating dock / mini-player surface (slightly translucent). */
  dock: string;
  /** Scrim behind dialogs and sheets. */
  scrim: string;
  /** Inverted toast surface. */
  toast: string;
  toastText: string;
  toastAction: string;
  /** Skeleton placeholder fills. */
  skeleton: string;
  skeletonSoft: string;
  /** Shadow color for the single floating elevation. */
  shadow: string;
}

export const lightTheme: ThemeColors = {
  background: '#F8FAF8',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSecondary: '#F1F5F2',
  primary: '#456B57',
  primaryLight: '#739783',
  primaryDark: '#365645',
  accent: '#4F7091',
  accentLight: '#7898B5',
  text: '#24352D',
  textMuted: '#66756C',
  textInverse: '#FFFFFF',
  border: '#E8EDE9',
  borderLight: '#EEF2EF',
  card: '#FFFFFF',
  cardHighlight: '#F1F5F2',
  patternFill: '#456B57',
  patternOpacity: 0.06,
  danger: '#B5655E',
  warning: '#B98A4A',
  success: '#739783',
  gold: '#7898B5',
  tabBarBackground: '#FFFFFF',
  tabBarBorder: '#E8EDE9',
  tabBarActive: '#456B57',
  tabBarInactive: '#66756C',

  sageSoft: '#E7F0E9',
  sageWash: '#EEF4F0',
  blueSoft: '#E8F0F8',
  blue: '#7898B5',
  blueText: '#4F7091',
  textFaint: '#93A097',
  dangerSoft: '#F7ECEA',
  dangerText: '#9A4B44',
  dock: 'rgba(255,255,255,0.96)',
  scrim: 'rgba(36,53,45,0.24)',
  toast: '#24352D',
  toastText: '#F1F5F2',
  toastAction: '#A9CDB4',
  skeleton: '#EEF3EF',
  skeletonSoft: '#F2F5F3',
  shadow: '#24352D',
};

export const darkTheme: ThemeColors = {
  background: '#121A16',
  surface: '#19231E',
  surfaceElevated: '#202C26',
  surfaceSecondary: '#1E2924',
  primary: '#8FB49F',
  primaryLight: '#A9C9B6',
  primaryDark: '#6E9581',
  accent: '#9DB8D2',
  accentLight: '#8AA8C4',
  text: '#E6EEE8',
  textMuted: '#A3B2A8',
  textInverse: '#121A16',
  border: '#2A3731',
  borderLight: '#24302A',
  card: '#19231E',
  cardHighlight: '#202C26',
  patternFill: '#A9C9B6',
  patternOpacity: 0.05,
  danger: '#D99088',
  warning: '#D6B27E',
  success: '#8FB49F',
  gold: '#8AA8C4',
  tabBarBackground: '#19231E',
  tabBarBorder: '#2A3731',
  tabBarActive: '#A9C9B6',
  tabBarInactive: '#8C9B91',

  sageSoft: '#26362D',
  sageWash: '#1F2C25',
  blueSoft: '#1F2B37',
  blue: '#8AA8C4',
  blueText: '#A9C1D8',
  textFaint: '#76857B',
  dangerSoft: '#3A2522',
  dangerText: '#E8ADA6',
  dock: 'rgba(25,35,30,0.97)',
  scrim: 'rgba(0,0,0,0.5)',
  toast: '#E6EEE8',
  toastText: '#1B2620',
  toastAction: '#456B57',
  skeleton: '#222E28',
  skeletonSoft: '#1E2924',
  shadow: '#000000',
};
