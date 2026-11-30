import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { floating, motion, radius, sizes, spacing } from '../../theme/tokens';
import type { IconName } from './IconButton';

export type ToastKind = 'success' | 'info' | 'error' | 'progress';

export interface ToastOptions {
  message: string;
  kind?: ToastKind;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  /** 0–1 for kind 'progress'. */
  progress?: number;
  durationMs?: number;
}

interface ToastContextType {
  show: (opts: ToastOptions) => void;
  hide: () => void;
  /** Bottom offset the toast must clear (dock height, excluding the safe area). */
  setBottomOffset: (px: number) => void;
  /** While the full player is open toasts sit just above its option bar. */
  setPlayerOpen: (open: boolean) => void;
}

const PLAYER_OFFSET = 88;

const ToastContext = createContext<ToastContextType | undefined>(undefined);

/**
 * Snackbar-style toasts. They float above the bottom dock (mini-player +
 * tabs) so they never cover playback controls, and respect the safe area.
 */
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const [dockOffset, setBottomOffset] = useState<number>(sizes.tabBar);
  const [playerOpen, setPlayerOpen] = useState(false);
  const bottomOffset = playerOpen ? PLAYER_OFFSET : dockOffset;
  const v = useState(() => new Animated.Value(0))[0];
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(v, { toValue: 0, duration: motion.fast, useNativeDriver: true }).start(() => setToast(null));
  }, [v]);

  const show = useCallback(
    (opts: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      setToast(opts);
      Animated.timing(v, { toValue: 1, duration: motion.base, easing: motion.easing, useNativeDriver: true }).start();
      if (opts.kind !== 'progress') {
        timer.current = setTimeout(hide, opts.durationMs ?? 3000);
      }
    },
    [v, hide]
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const kind = toast?.kind ?? 'info';
  const isError = kind === 'error';
  const isProgress = kind === 'progress';
  const icon: IconName =
    toast?.icon ?? (kind === 'success' ? 'checkmark' : isError ? 'alert-circle-outline' : isProgress ? 'arrow-down' : 'information-circle-outline');

  const bg = isError ? colors.dangerSoft : isProgress ? colors.surface : colors.toast;
  const fg = isError ? colors.dangerText : isProgress ? colors.text : colors.toastText;
  const accent = isError ? colors.dangerText : isProgress ? colors.blueText : colors.toastAction;

  return (
    <ToastContext.Provider value={{ show, hide, setBottomOffset, setPlayerOpen }}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrap,
            {
              bottom: Math.max(insets.bottom, spacing.xs) + bottomOffset + spacing.sm,
              opacity: v,
              transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
            },
          ]}
        >
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole={isError ? 'alert' : undefined}
            style={[
              styles.toast,
              { backgroundColor: bg },
              isProgress && [floating(colors.shadow), { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }],
            ]}
          >
            <View style={styles.row}>
              <Ionicons name={icon} size={20} color={accent} />
              <Text style={[textStyles.body, styles.msg, { color: fg }]} numberOfLines={2}>
                {toast.message}
              </Text>
              {isProgress && typeof toast.progress === 'number' && (
                <Text style={[textStyles.duration, { color: colors.blueText }]}>{Math.round(toast.progress * 100)}%</Text>
              )}
              {toast.actionLabel && (
                <Pressable
                  onPress={() => {
                    toast.onAction?.();
                    hide();
                  }}
                  hitSlop={12}
                  accessibilityRole="button"
                >
                  <Text style={[textStyles.overline, { color: accent }]}>{toast.actionLabel}</Text>
                </Pressable>
              )}
            </View>
            {isProgress && (
              <View style={[styles.track, { backgroundColor: colors.blueSoft }]}>
                <View style={[styles.fill, { backgroundColor: colors.blue, width: `${(toast.progress ?? 0) * 100}%` }]} />
              </View>
            )}
          </View>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.sm, right: spacing.sm, zIndex: 100, elevation: 20 },
  toast: { borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  msg: { flex: 1 },
  track: { height: 3, borderRadius: 2, overflow: 'hidden', direction: 'ltr' },
  fill: { height: 3, borderRadius: 2 },
});
