import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityActionEvent,
  Animated,
  PanResponder,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { motion, radius, spacing } from '../../theme/tokens';
import { haptics } from '../../lib/haptics';
import type { IconName } from './IconButton';

export interface SwipeAction {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}

const ACTION_WIDTH = 92;
/** Movement before a touch stops being a tap. */
const TAP_SLOP = 10;
/** Horizontal travel (and dominance over vertical) before it counts as a swipe. */
const SWIPE_START = 14;
const LONG_PRESS_MS = 420;
/** Keep clear of the OS edge-swipe (back) zones. */
const EDGE_GUARD = 28;

/* ───────── Open-row registry: at most one row open, app-wide ───────── */

let openRow: { id: number; close: () => void } | null = null;
let lastDismissAt = 0;
let rowSeq = 0;

function registerOpenRow(id: number, close: () => void) {
  if (openRow && openRow.id !== id) dismissOpenSwipeRow();
  openRow = { id, close };
}

function unregisterOpenRow(id: number) {
  if (openRow?.id === id) openRow = null;
}

function isAnotherRowOpen(id: number): boolean {
  return openRow !== null && openRow.id !== id;
}

function dismissedJustNow(): boolean {
  return Date.now() - lastDismissAt < 250;
}

/** Closes the open row, if any. Returns true when something was closed. */
export function dismissOpenSwipeRow(): boolean {
  if (!openRow) return false;
  const r = openRow;
  openRow = null;
  r.close();
  lastDismissAt = Date.now();
  return true;
}

/**
 * Wrap a list (or a whole screen) in this so that touching anywhere while a
 * row is open closes it. The closing touch is swallowed by rows, so it never
 * plays a recording by accident; buttons elsewhere still work normally.
 */
export const SwipeDismissArea: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({
  children,
  style,
}) => (
  <View
    style={style}
    // Capture phase runs before any child claims the touch; we never claim it.
    onStartShouldSetResponderCapture={() => {
      dismissOpenSwipeRow();
      return false;
    }}
  >
    {children}
  </View>
);

interface SwipeableRowProps {
  action?: SwipeAction;
  onPress: () => void;
  onLongPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  selected?: boolean;
}

/**
 * A row that owns its whole touch interaction with ONE responder, so tap,
 * long-press and swipe can never fight each other:
 *
 *  - tap (moved < 10dp, released before long-press) → onPress
 *  - hold 420ms without moving → onLongPress
 *  - clearly horizontal drag → reveals the action on the left (the trailing
 *    side under RTL); it locks open until the action or anything else is tapped
 *  - vertical drag → handed to the list so scrolling is never blocked
 *
 * Trailing buttons inside the row (⋮, ♥) keep their own touches.
 */
export const SwipeableRow: React.FC<SwipeableRowProps> = ({
  action,
  onPress,
  onLongPress,
  children,
  style,
  accessibilityLabel,
  accessibilityHint,
  selected,
}) => {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const [id] = useState(() => ++rowSeq);
  const [x] = useState(() => new Animated.Value(0));
  const [pressed] = useState(() => new Animated.Value(0));

  // Latest props for the once-created responder.
  const latest = useRef({ action, onPress, onLongPress, width });
  useEffect(() => {
    latest.current = { action, onPress, onLongPress, width };
  }, [action, onPress, onLongPress, width]);

  const isOpen = useRef(false);
  const gesture = useRef({
    mode: 'idle' as 'idle' | 'tap' | 'swipe' | 'scroll',
    swallow: false,
    longFired: false,
    crossed: false,
    timer: null as ReturnType<typeof setTimeout> | null,
  });

  const animatePressed = (v: number) =>
    Animated.timing(pressed, { toValue: v, duration: v ? 80 : motion.fast, useNativeDriver: true }).start();

  const settle = (toOpen: boolean) => {
    isOpen.current = toOpen;
    if (toOpen) registerOpenRow(id, () => settleRef.current(false));
    else unregisterOpenRow(id);
    Animated.timing(x, {
      toValue: toOpen ? ACTION_WIDTH : 0,
      duration: motion.base,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  };
  const settleRef = useRef(settle);
  useEffect(() => {
    settleRef.current = settle;
  });

  useEffect(
    () => () => {
      unregisterOpenRow(id);
      if (gesture.current.timer) clearTimeout(gesture.current.timer);
    },
    [id]
  );

  const clearTimer = () => {
    const g = gesture.current;
    if (g.timer) clearTimeout(g.timer);
    g.timer = null;
  };

  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Until we commit to a horizontal swipe, let the list take over (scroll).
      onPanResponderTerminationRequest: () => gesture.current.mode !== 'swipe',
      onPanResponderGrant: () => {
        const g = gesture.current;
        g.mode = 'tap';
        g.longFired = false;
        g.crossed = false;
        // A touch that closes an open row (this one or another) is not a tap.
        g.swallow = dismissedJustNow() || isOpen.current || isAnotherRowOpen(id);
        if (g.swallow) {
          if (isOpen.current) settleRef.current(false);
          else dismissOpenSwipeRow();
          return;
        }
        animatePressed(1);
        if (latest.current.onLongPress) {
          g.timer = setTimeout(() => {
            if (g.mode !== 'tap') return;
            g.longFired = true;
            animatePressed(0);
            haptics.medium();
            latest.current.onLongPress?.();
          }, LONG_PRESS_MS);
        }
      },
      onPanResponderMove: (_, s) => {
        const g = gesture.current;
        if (g.mode === 'scroll' || g.swallow || g.longFired) return;

        if (g.mode === 'tap') {
          const horizontal = Math.abs(s.dx) > SWIPE_START && Math.abs(s.dx) > Math.abs(s.dy) * 1.5;
          const nearEdge = s.x0 < EDGE_GUARD || s.x0 > latest.current.width - EDGE_GUARD;
          if (horizontal && latest.current.action && !nearEdge) {
            g.mode = 'swipe';
            clearTimer();
            animatePressed(0);
          } else if (Math.abs(s.dx) > TAP_SLOP || Math.abs(s.dy) > TAP_SLOP) {
            g.mode = 'scroll';
            clearTimer();
            animatePressed(0);
            return;
          } else {
            return;
          }
        }

        // Swiping: content follows the finger toward the right.
        let next = s.dx;
        if (next < 0) next *= 0.2;
        if (next > ACTION_WIDTH) next = ACTION_WIDTH + (next - ACTION_WIDTH) * 0.3;
        x.setValue(next);
        const crossed = next > ACTION_WIDTH * 0.6;
        if (crossed !== g.crossed) {
          g.crossed = crossed;
          haptics.selection();
        }
      },
      onPanResponderRelease: (_, s) => {
        const g = gesture.current;
        clearTimer();
        animatePressed(0);
        if (g.mode === 'swipe') {
          settleRef.current(s.dx > ACTION_WIDTH * 0.5 || s.vx > 0.6);
        } else if (g.mode === 'tap' && !g.swallow && !g.longFired) {
          latest.current.onPress();
        }
        g.mode = 'idle';
      },
      onPanResponderTerminate: () => {
        const g = gesture.current;
        clearTimer();
        animatePressed(0);
        if (g.mode === 'swipe') settleRef.current(false);
        g.mode = 'idle';
      },
    })
  );

  const onA11yAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === 'activate') onPress();
    else if (name === 'longpress') onLongPress?.();
    else if (name === 'swipeAction') action?.onPress();
  };

  const danger = action?.tone === 'danger';

  return (
    <View style={styles.wrap}>
      {action && (
        // Always touchable: when closed the content covers it completely, and
        // keeping it stable means a tap on it is never lost mid-close.
        <View style={[StyleSheet.absoluteFill, styles.under]} pointerEvents="box-none">
          <Pressable
            onPress={() => {
              haptics.light();
              settle(false);
              action.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={({ pressed: p }) => [
              styles.action,
              { backgroundColor: danger ? colors.dangerSoft : colors.blueSoft, opacity: p ? 0.8 : 1 },
            ]}
          >
            <Ionicons name={action.icon} size={20} color={danger ? colors.dangerText : colors.blueText} />
            <Text style={[textStyles.label, { color: danger ? colors.dangerText : colors.blueText }]} numberOfLines={1}>
              {action.label}
            </Text>
          </Pressable>
        </View>
      )}
      <Animated.View
        {...pan.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ selected }}
        accessibilityActions={[
          { name: 'activate' },
          ...(onLongPress ? [{ name: 'longpress', label: 'خيارات التسجيل' }] : []),
          ...(action ? [{ name: 'swipeAction', label: action.label }] : []),
        ]}
        onAccessibilityAction={onA11yAction}
        style={[
          style,
          {
            transform: [{ translateX: x }],
            opacity: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }),
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderRadius: radius.lg },
  // Action lives at the physical left (the trailing side under RTL).
  under: { flexDirection: 'row', justifyContent: 'flex-start', direction: 'ltr', alignItems: 'stretch' },
  action: {
    width: ACTION_WIDTH - spacing.xs,
    marginVertical: 4,
    marginLeft: 4,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
