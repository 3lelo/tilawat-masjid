/**
 * Subtle haptic feedback.
 *
 * expo-haptics is loaded defensively: on a dev/production build made before
 * the module was added, the native side is missing and every call becomes a
 * silent no-op instead of crashing the app.
 */
type HapticsModule = typeof import('expo-haptics');

let Haptics: HapticsModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Haptics = require('expo-haptics') as HapticsModule;
} catch {
  Haptics = null;
}

function safe(fn: (h: HapticsModule) => Promise<void>) {
  if (!Haptics) return;
  fn(Haptics).catch(() => {});
}

export const haptics = {
  /** Selection changes: month switch, speed option, tab. */
  selection: () => safe((h) => h.selectionAsync()),
  /** Light tap: play/pause, snap points, swipe threshold reached. */
  light: () => safe((h) => h.impactAsync(h.ImpactFeedbackStyle.Light)),
  /** Medium: player expand/collapse, long-press menu. */
  medium: () => safe((h) => h.impactAsync(h.ImpactFeedbackStyle.Medium)),
  success: () => safe((h) => h.notificationAsync(h.NotificationFeedbackType.Success)),
  warning: () => safe((h) => h.notificationAsync(h.NotificationFeedbackType.Warning)),
};
