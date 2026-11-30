import { TextStyle } from 'react-native';

/**
 * Typography — Readex Pro.
 *
 * Line heights are ~1.7x the font size on purpose: Readex Pro's Arabic
 * glyphs extend to 1.2em above / 0.555em below the baseline (OS/2 win
 * metrics = 1.755em). Android clips anything outside the text box, so tighter
 * line heights cut off descenders and marks at the bottom.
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
    xxs: 19,
    xs: 21,
    sm: 23,
    md: 26,
    lg: 31,
    xl: 38,
    xxl: 44,
    title: 52,
    display: 76,
  },
};

// The app forces RTL (index.ts), so default ("auto") alignment already starts
// on the right. Avoid textAlign:'right' — RN mirrors it to the left under RTL.
const rtl: TextStyle = { writingDirection: 'rtl' };

/** Ready-made text styles. Combine with a color from the theme. */
export const textStyles = {
  display: { ...rtl, fontFamily: fontFamilies.light, fontSize: 44, lineHeight: 76 } as TextStyle,
  pageTitle: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 30, lineHeight: 52 } as TextStyle,
  title: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 22, lineHeight: 38 } as TextStyle,
  section: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 18, lineHeight: 31 } as TextStyle,
  item: { ...rtl, fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 26 } as TextStyle,
  itemStrong: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 15, lineHeight: 26 } as TextStyle,
  body: { ...rtl, fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 24 } as TextStyle,
  meta: { ...rtl, fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 21 } as TextStyle,
  overline: { ...rtl, fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 21 } as TextStyle,
  label: { fontFamily: fontFamilies.medium, fontSize: 11, lineHeight: 19, textAlign: 'center' } as TextStyle,
  /** Durations / timestamps: LTR, tabular digits so they don't jitter. */
  duration: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 21,
    writingDirection: 'ltr',
    fontVariant: ['tabular-nums'],
  } as TextStyle,
};
