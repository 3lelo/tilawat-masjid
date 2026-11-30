import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/** Four soft bars that breathe while audio plays; static when paused. */
export const Equalizer: React.FC<{ color: string; playing: boolean; size?: number }> = ({
  color,
  playing,
  size = 18,
}) => {
  const reduced = useReducedMotion();
  const bars = useState(() => [0, 1, 2, 3].map(() => new Animated.Value(0.5)))[0];
  const rest = [0.45, 0.9, 0.6, 0.75];

  useEffect(() => {
    if (!playing || reduced) {
      bars.forEach((b, i) => b.setValue(rest[i]));
      return;
    }
    const loops = bars.map((b, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(b, { toValue: 1, duration: 420 + i * 90, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b, { toValue: 0.3, duration: 420 + i * 90, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, reduced]);

  const barW = Math.max(2, Math.round(size / 7));

  return (
    <View style={[styles.row, { height: size, gap: barW * 0.8 }]} accessibilityElementsHidden importantForAccessibility="no">
      {bars.map((b, i) => (
        <Animated.View
          key={i}
          style={{ width: barW, height: size, borderRadius: barW, backgroundColor: color, transform: [{ scaleY: b }] }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', direction: 'ltr' },
});
