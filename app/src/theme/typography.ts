import { TextStyle } from 'react-native';

/**
 * Typography — Readex Pro.
 * Hierarchy comes from size first, weight second. Nothing heavier than 500
 * in the UI: `fontFamilyBold` intentionally maps to Medium so legacy call
 * sites soften automatically.
 */
export const fontFamilies = {
  light: 'ReadexPro-Light',
  regular: 'ReadexPro-Regular',
  medium: 'ReadexPro-Medium',
};

export const typography = {
  fontFamily: fontFamilies.regular,
  fontFamilyLight: fontFamilies.light,
  fontFamilyMedium: fontFamilies.medium,
  /** Legacy alias — maps to Medium (500). */
  fontFamilyBold: fontFamilies.medium,

  sizes: {
    xxs: 11,
    xs: 12,
    sm: 13,
    md: 15,
    lg: 18,
    xl: 22,
    xxl: 26,
    title: 30,
    display: 48,
  },

  lineHeights: {
    xxs: 16,
    xs: 18,
    sm: 20,
    md: 24,
    lg: 28,
    xl: 32,
    xxl: 36,
    title: 40,
    display: 56,
  },
};

// The app forces RTL (index.ts), so default ("auto") alignment already starts
// on the right. Avoid textAlign:'right' — RN mirrors it to the left under RTL.
const rtl: TextStyle = { writingDirection: 'rtl' };

/** Ready-made text styles. Combine with a color from the theme. */
export const textStyles = {
  display: { ...rtl, fontFamily: fontFamilies.light, fontSize: 48, lineHeight: 56 } as TextStyle,
  pageTitle: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 30, lineHeight: 40 } as TextStyle,
  title: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 22, lineHeight: 32 } as TextStyle,
  section: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 18, lineHeight: 28 } as TextStyle,
  item: { ...rtl, fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 24 } as TextStyle,
  itemStrong: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 15, lineHeight: 24 } as TextStyle,
  body: { ...rtl, fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 24 } as TextStyle,
  meta: { ...rtl, fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 18 } as TextStyle,
  overline: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 } as TextStyle,
  label: { fontFamily: fontFamilies.medium, fontSize: 11, lineHeight: 16, textAlign: 'center' } as TextStyle,
  /** Durations / timestamps: LTR, tabular digits so they don't jitter. */
  duration: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  } as TextStyle,
};
