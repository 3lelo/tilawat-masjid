import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path, G, Line, Polygon } from 'react-native-svg';
import { useAppTheme } from '../../context/ThemeContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { variantForSeed } from '../CoverArt';
import { haptics } from '../../lib/haptics';
import { motion } from '../../theme/tokens';

interface PlayerArtworkProps {
  seed?: string | null;
  trackId?: string;
  size: number;
  playing: boolean;
  canNext: boolean;
  canPrevious: boolean;
  onNext: () => void;
  onPrevious: () => void;
}

const OUTER_STAR =
  '44,24 38.1,29.9 38.1,38.1 29.9,38.1 24,44 18.1,38.1 9.9,38.1 9.9,29.9 4,24 9.9,18.1 9.9,9.9 18.1,9.9 24,4 29.9,9.9 38.1,9.9 38.1,18.1';
const INNER_STAR =
  '38,24 33.9,28.1 33.9,33.9 28.1,33.9 24,38 19.9,33.9 14.1,33.9 14.1,28.1 10,24 14.1,19.9 14.1,14.1 19.9,14.1 24,10 28.1,14.1 33.9,14.1 33.9,19.9';

/**
 * Layered geometric artwork: tonal gradient, a slowly turning rosette (only
 * while playing, never under reduce-motion), and a mihrab arch holding the
 * sound-wave mark. Each collection gets its own tint.
 *
 * Swipe horizontally to change recording (RTL: swipe right → next, left →
 * previous). Only clearly horizontal drags are claimed; vertical drags pass
 * through to the sheet's swipe-down.
 */
export const PlayerArtwork: React.FC<PlayerArtworkProps> = ({
  seed,
  trackId,
  size,
  playing,
  canNext,
  canPrevious,
  onNext,
  onPrevious,
}) => {
  const { colors, isDark } = useAppTheme();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const spin = useState(() => new Animated.Value(0))[0];
  const dragX = useState(() => new Animated.Value(0))[0];
  const enter = useState(() => new Animated.Value(1))[0];
  const spinLoop = useRef<Animated.CompositeAnimation | null>(null);

  // Rosette rotation: 90s per turn, paused (not reset) when audio pauses.
  useEffect(() => {
    if (playing && !reduced) {
      spin.stopAnimation((v) => {
        spin.setValue(v % 1);
        spinLoop.current = Animated.loop(
          Animated.timing(spin, { toValue: 1, duration: 90000, easing: Easing.linear, useNativeDriver: true })
        );
        spinLoop.current.start();
      });
    } else {
      spinLoop.current?.stop();
    }
    return () => spinLoop.current?.stop();
  }, [playing, reduced, spin]);

  // Gentle fade/scale-in when the recording changes.
  useEffect(() => {
    if (reduced) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: motion.slow, easing: motion.easing, useNativeDriver: true }).start();
  }, [trackId, reduced, enter]);

  const latest = useRef({ canNext, canPrevious, onNext, onPrevious });
  useEffect(() => {
    latest.current = { canNext, canPrevious, onNext, onPrevious };
  }, [canNext, canPrevious, onNext, onPrevious]);

  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const pan = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const { canNext: n, canPrevious: p } = latest.current;
        const allowed = (g.dx > 0 && n) || (g.dx < 0 && p);
        dragX.setValue(allowed ? g.dx : g.dx * 0.25);
      },
      onPanResponderRelease: (_, g) => {
        const { canNext: n, canPrevious: p, onNext: next, onPrevious: prev } = latest.current;
        const far = Math.abs(g.dx) > width * 0.22 || Math.abs(g.vx) > 0.8;
        const goNext = far && g.dx > 0 && n;
        const goPrev = far && g.dx < 0 && p;
        if (goNext || goPrev) {
          haptics.light();
          Animated.timing(dragX, {
            toValue: (g.dx > 0 ? 1 : -1) * width,
            duration: motion.base,
            easing: motion.easing,
            useNativeDriver: true,
          }).start(() => {
            dragX.setValue(0);
            if (goNext) next();
            else prev();
          });
        } else {
          Animated.spring(dragX, { toValue: 0, damping: 20, stiffness: 240, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragX, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  )[0];

  const v = variantForSeed(seed);
  const tint =
    v === 'mist'
      ? { a: isDark ? '#1F2B37' : '#E8F0F8', b: isDark ? '#2A3B4C' : '#C7D7E6', arch: isDark ? '#5D7A97' : '#4F7091', line: isDark ? '#A9C1D8' : '#4F7091' }
      : v === 'pale'
        ? { a: isDark ? '#202C26' : '#F1F5F2', b: isDark ? '#2C3B33' : '#DCE6DF', arch: isDark ? '#6E9581' : '#739783', line: isDark ? '#A9C9B6' : '#456B57' }
        : { a: isDark ? '#26362D' : '#E7F0E9', b: isDark ? '#33483C' : '#C9DBCF', arch: isDark ? '#5E8570' : '#456B57', line: isDark ? '#A9C9B6' : '#456B57' };

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const s = size / 310;

  return (
    <Animated.View
      {...pan.panHandlers}
      accessible
      accessibilityRole="image"
      accessibilityLabel="غلاف التسجيل"
      accessibilityHint="اسحب أفقياً للانتقال إلى التسجيل التالي أو السابق"
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: 36 * s,
          backgroundColor: tint.a,
          shadowColor: colors.primary,
          opacity: Animated.multiply(
            enter,
            dragX.interpolate({ inputRange: [-width, 0, width], outputRange: [0.4, 1, 0.4] })
          ),
          transform: [
            { translateX: dragX },
            { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
            { rotate: dragX.interpolate({ inputRange: [-width, 0, width], outputRange: ['-4deg', '0deg', '4deg'] }) },
          ],
        },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: 36 * s, overflow: 'hidden' }]}>
        <Svg width={size} height={size} viewBox="0 0 310 310">
          <Defs>
            <LinearGradient id="art-bg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={tint.a} />
              <Stop offset="1" stopColor={tint.b} />
            </LinearGradient>
            <LinearGradient id="art-arch" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={tint.arch} stopOpacity={0.85} />
              <Stop offset="1" stopColor={tint.arch} />
            </LinearGradient>
          </Defs>
          <Rect width="310" height="310" fill="url(#art-bg)" />
          <Circle cx="155" cy="128" r="118" fill={colors.blueSoft} opacity={isDark ? 0.25 : 0.5} />
        </Svg>

        <Animated.View
          style={[
            styles.rosette,
            { width: 260 * s, height: 260 * s, left: 25 * s, top: -2 * s, transform: [{ rotate }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 48 48">
            <G fill="none" stroke={tint.line} strokeWidth={0.18} opacity={0.55}>
              <Polygon points={OUTER_STAR} />
              <Polygon points={INNER_STAR} />
              <Circle cx="24" cy="24" r="16" />
              <Circle cx="24" cy="24" r="7.5" />
            </G>
          </Svg>
        </Animated.View>

        <Svg width={size} height={size} viewBox="0 0 310 310" style={StyleSheet.absoluteFill}>
          <Path d="M95 310 V200 C95 160 120 134 155 116 C190 134 215 160 215 200 V310 Z" fill="url(#art-arch)" />
          <Path d="M115 310 V206 C115 176 133 157 155 145 C177 157 195 176 195 206 V310" fill="none" stroke="#E7F0E9" strokeWidth={1} opacity={0.35} />
          <G stroke="#E7F0E9" strokeWidth={5} strokeLinecap="round" opacity={0.95}>
            <Line x1="137" y1="232" x2="137" y2="250" />
            <Line x1="149" y1="218" x2="149" y2="264" />
            <Line x1="161" y1="226" x2="161" y2="256" />
            <Line x1="173" y1="236" x2="173" y2="246" />
          </G>
        </Svg>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  frame: {
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.16,
    shadowRadius: 40,
    elevation: 10,
  },
  rosette: { position: 'absolute' },
});
