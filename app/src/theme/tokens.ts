/**
 * Layout tokens — spacing, radii, sizes, elevation, motion.
 * Everything is on a 4/8dp grid. Use these instead of ad-hoc numbers.
 */
import { Easing, ViewStyle } from 'react-native';

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  /** Horizontal page gutter. */
  gutter: 20,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  xs: 8,
  sm: 12,
  /** Buttons, icon buttons. */
  md: 14,
  /** Cover art, list cards. */
  lg: 16,
  /** Mini-player, cards. */
  xl: 20,
  /** Dialogs, artwork. */
  xxl: 24,
  sheet: 28,
  pill: 999,
};

export const sizes = {
  /** Minimum touch target. */
  touch: 48,
  iconButton: 44,
  icon: { sm: 18, md: 22, lg: 26 },
  appBar: 56,
  tabBar: 64,
  miniPlayer: 64,
  /** Space between floating mini-player and the tab bar / screen edges. */
  dockInset: 12,
  rowArt: 48,
};

/** The one floating elevation (mini-player, menus, toasts). */
export const floating = (shadowColor: string): ViewStyle => ({
  shadowColor,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.08,
  shadowRadius: 24,
  elevation: 6,
});

export const motion = {
  fast: 160,
  base: 220,
  slow: 320,
  easing: Easing.bezier(0.2, 0, 0, 1),
};
