import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { motion, radius, spacing } from '../theme/tokens';
import { countLabel, RECORDING_FORMS, formatTotalDuration } from '../lib/formatters';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface MonthGroupHeaderProps {
  label: string;
  count: number;
  totalSeconds: number;
  /** 0–1 share of the busiest month — drawn as a slim bar. */
  share: number;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * Collapsible month header for year archives. The whole row is the toggle;
 * the chevron turns to show state and screen readers hear expanded/collapsed.
 */
export const MonthGroupHeader: React.FC<MonthGroupHeaderProps> = ({
  label,
  count,
  totalSeconds,
  share,
  expanded,
  onToggle,
}) => {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(expanded ? 1 : 0));

  useEffect(() => {
    Animated.timing(turn, {
      toValue: expanded ? 1 : 0,
      duration: reduced ? 0 : motion.base,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [expanded, reduced, turn]);

  const duration = formatTotalDuration(totalSeconds);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${label}، ${countLabel(count, RECORDING_FORMS)}`}
        accessibilityHint={expanded ? 'اضغط لطي الشهر' : 'اضغط لعرض تسجيلات الشهر'}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: expanded ? colors.sageWash : colors.surface,
            borderColor: expanded ? colors.sageSoft : colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={styles.text}>
          <Text style={[textStyles.section, { color: colors.text }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {countLabel(count, RECORDING_FORMS)}
            {duration ? ` · ${duration}` : ''}
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.borderLight }]}>
          <View style={[styles.fill, { width: `${Math.max(8, share * 100)}%`, backgroundColor: expanded ? colors.blue : colors.primaryLight }]} />
        </View>
        <Animated.View
          style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}
        >
          <Ionicons name="chevron-down" size={20} color={expanded ? colors.primary : colors.textMuted} />
        </Animated.View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.sm, paddingTop: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 64,
    paddingStart: spacing.md,
    paddingEnd: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, minWidth: 0 },
  track: { width: 56, height: 4, borderRadius: 2, overflow: 'hidden', direction: 'ltr' },
  fill: { height: 4, borderRadius: 2 },
});
