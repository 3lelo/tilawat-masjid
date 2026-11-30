import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { radius, sizes, spacing } from '../theme/tokens';

/** Slow shared pulse (1.6s). Static under reduce-motion. */
function usePulse() {
  const reduced = useReducedMotion();
  const v = useState(() => new Animated.Value(0.6))[0];
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.6, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, v]);
  return v;
}

export const SkeletonCard: React.FC = () => {
  const { colors } = useAppTheme();
  const pulse = usePulse();
  return (
    <Animated.View style={[styles.row, { opacity: pulse }]}>
      <View style={[styles.art, { backgroundColor: colors.skeleton }]} />
      <View style={styles.lines}>
        <View style={[styles.lineLong, { backgroundColor: colors.skeleton }]} />
        <View style={[styles.lineShort, { backgroundColor: colors.skeletonSoft }]} />
      </View>
    </Animated.View>
  );
};

export const SkeletonList: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <View style={styles.container} accessibilityLabel="جارٍ التحميل" accessibilityRole="progressbar">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </View>
);

/** Two cover placeholders, for collection grids. */
export const SkeletonTiles: React.FC<{ width: number }> = ({ width }) => {
  const { colors } = useAppTheme();
  const pulse = usePulse();
  return (
    <Animated.View style={[styles.tiles, { opacity: pulse }]}>
      {[0, 1].map((i) => (
        <View key={i} style={{ width, gap: spacing.sm }}>
          <View style={{ width, height: width, borderRadius: radius.lg, backgroundColor: colors.skeleton }} />
          <View style={[styles.lineLong, { width: '70%', backgroundColor: colors.skeleton }]} />
          <View style={[styles.lineShort, { backgroundColor: colors.skeletonSoft }]} />
        </View>
      ))}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 64, paddingHorizontal: spacing.xs },
  art: { width: sizes.rowArt, height: sizes.rowArt, borderRadius: radius.sm },
  lines: { flex: 1, gap: spacing.xs },
  lineLong: { height: 12, borderRadius: 6, width: '72%' },
  lineShort: { height: 10, borderRadius: 5, width: '42%' },
  tiles: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.gutter },
});
