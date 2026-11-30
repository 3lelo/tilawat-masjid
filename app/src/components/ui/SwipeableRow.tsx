import React, { useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';
import { haptics } from '../../lib/haptics';
import type { IconName } from './IconButton';

export interface SwipeAction {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}

const ACTION_WIDTH = 92;
/** Keep clear of the OS edge-swipe (back) zones. */
const EDGE_GUARD = 28;

/**
 * Row that can be dragged toward the right to reveal one contextual action on
 * the left — the trailing side under RTL, mirroring the platform convention.
 * It locks open so the action is a deliberate tap, and closes on a tap on the
 * row or a drag back. Only clearly horizontal drags are claimed, so vertical
 * list scrolling is never hijacked.
 */
export const SwipeableRow: React.FC<{ action?: SwipeAction; children: React.ReactNode }> = ({ action, children }) => {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const x = useState(() => new Animated.Value(0))[0];
  const openRef = useRef(false);
  const [open, setOpen] = useState(false);
  const crossedRef = useRef(false);

  const settle = (toOpen: boolean) => {
    openRef.current = toOpen;
    setOpen(toOpen);
    Animated.spring(x, {
      toValue: toOpen ? ACTION_WIDTH : 0,
      damping: 24,
      stiffness: 280,
      useNativeDriver: true,
    }).start();
  };

  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const pan = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => {
        if (g.x0 < EDGE_GUARD || g.x0 > width - EDGE_GUARD) return false;
        return Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 2;
      },
      onPanResponderGrant: () => {
        crossedRef.current = false;
      },
      onPanResponderMove: (_, g) => {
        const base = openRef.current ? ACTION_WIDTH : 0;
        let next = base + g.dx;
        if (next < 0) next = next * 0.25; // resistance the "wrong" way
        if (next > ACTION_WIDTH) next = ACTION_WIDTH + (next - ACTION_WIDTH) * 0.3;
        x.setValue(next);
        const crossed = next > ACTION_WIDTH * 0.6;
        if (crossed !== crossedRef.current) {
          crossedRef.current = crossed;
          haptics.selection();
        }
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        const base = openRef.current ? ACTION_WIDTH : 0;
        const pos = base + g.dx;
        settle(pos > ACTION_WIDTH * 0.5 || g.vx > 0.6);
      },
      onPanResponderTerminate: () => settle(openRef.current),
    })
  )[0];

  if (!action) return <>{children}</>;

  const danger = action.tone === 'danger';

  return (
    <View style={styles.wrap}>
      <View style={[StyleSheet.absoluteFill, styles.under]}>
        <Pressable
          onPress={() => {
            haptics.light();
            settle(false);
            action.onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={[styles.action, { backgroundColor: danger ? colors.dangerSoft : colors.blueSoft }]}
        >
          <Ionicons name={action.icon} size={20} color={danger ? colors.dangerText : colors.blueText} />
          <Text style={[textStyles.label, { color: danger ? colors.dangerText : colors.blueText }]} numberOfLines={1}>
            {action.label}
          </Text>
        </Pressable>
      </View>
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }] }}>
        {children}
        {open && (
          <Pressable style={StyleSheet.absoluteFill} onPress={() => settle(false)} accessibilityLabel="إغلاق الإجراء" />
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderRadius: radius.lg },
  // Action lives at the physical left (the end side under RTL).
  under: { flexDirection: 'row', justifyContent: 'flex-start', direction: 'ltr', alignItems: 'stretch' },
  action: {
    width: ACTION_WIDTH - spacing.xs,
    marginVertical: 4,
    marginLeft: 4,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    alignSelf: 'stretch',
  },
});
