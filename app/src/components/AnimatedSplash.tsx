import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useColorScheme } from 'react-native';
import Svg, { Rect, Path, G, Line, Polygon, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { IslamicPattern } from '../theme/IslamicPattern';
import { useReducedMotion } from '../hooks/useReducedMotion';

const OUTER_STAR =
  '44,24 38.1,29.9 38.1,38.1 29.9,38.1 24,44 18.1,38.1 9.9,38.1 9.9,29.9 4,24 9.9,18.1 9.9,9.9 18.1,9.9 24,4 29.9,9.9 38.1,9.9 38.1,18.1';

/**
 * Continues the native splash (same background, same 112dp mark, same
 * centre) with a calm reveal: a star ring breathes in around the mark, the
 * mosque's name fades up, then everything dissolves into the app.
 */
export const AnimatedSplash: React.FC<{ ready: boolean; onDone: () => void }> = ({ ready, onDone }) => {
  const dark = useColorScheme() === 'dark';
  const reduced = useReducedMotion();
  const ring = useState(() => new Animated.Value(0))[0];
  const name = useState(() => new Animated.Value(0))[0];
  const out = useState(() => new Animated.Value(1))[0];
  const introDone = useRef(false);
  const readyRef = useRef(ready);

  const bg = dark ? '#121A16' : '#F1F5F2';
  const ink = dark ? '#E6EEE8' : '#24352D';
  const muted = dark ? '#A3B2A8' : '#66756C';

  const finish = () => {
    Animated.timing(out, {
      toValue: 0,
      duration: reduced ? 120 : 380,
      easing: Easing.bezier(0.2, 0, 0, 1),
      useNativeDriver: true,
    }).start(onDone);
  };

  useEffect(() => {
    readyRef.current = ready;
    if (ready && introDone.current) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (reduced) {
      ring.setValue(1);
      name.setValue(1);
      introDone.current = true;
      if (readyRef.current) finish();
      return;
    }
    Animated.sequence([
      Animated.parallel([
        Animated.timing(ring, { toValue: 1, duration: 700, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: true }),
        Animated.timing(name, { toValue: 1, duration: 600, delay: 220, easing: Easing.bezier(0.2, 0, 0, 1), useNativeDriver: true }),
      ]),
      Animated.delay(260),
    ]).start(() => {
      introDone.current = true;
      if (readyRef.current) finish();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: bg, opacity: out }]} pointerEvents="none">
      <IslamicPattern color={dark ? '#A9C9B6' : '#456B57'} opacity={0.07} />
      <View style={styles.center}>
        <Animated.View
          style={[
            styles.ring,
            {
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }],
            },
          ]}
        >
          <Svg width={200} height={200} viewBox="0 0 48 48">
            <G fill="none" stroke="#739783" strokeWidth={0.25}>
              <Polygon points={OUTER_STAR} />
              <Circle cx="24" cy="24" r="15.5" />
            </G>
          </Svg>
        </Animated.View>
        <Svg width={112} height={112} viewBox="0 0 180 180" accessibilityLabel="المسجد الكبير">
          <Defs>
            <LinearGradient id="splash-tile" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#557C67" />
              <Stop offset="1" stopColor="#3E6150" />
            </LinearGradient>
          </Defs>
          <Rect width="180" height="180" rx="40" fill="url(#splash-tile)" />
          <Path d="M52 140 V84 C52 60 68 44 90 34 C112 44 128 60 128 84 V140" fill="none" stroke="#E7F0E9" strokeWidth={7} />
          <G stroke="#E7F0E9" strokeWidth={7} strokeLinecap="round">
            <Line x1="72" y1="104" x2="72" y2="120" />
            <Line x1="84" y1="88" x2="84" y2="128" />
            <Line x1="96" y1="96" x2="96" y2="124" />
            <Line x1="108" y1="106" x2="108" y2="118" />
          </G>
          <Line x1="40" y1="140" x2="140" y2="140" stroke="#A9C1D8" strokeWidth={5} strokeLinecap="round" />
        </Svg>
      </View>
      <Animated.View
        style={[
          styles.nameBlock,
          {
            opacity: name,
            transform: [{ translateY: name.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          },
        ]}
      >
        <Text style={[styles.name, { color: ink }]}>المسجد الكبير</Text>
        <Text style={[styles.tagline, { color: muted }]}>تلاوات · خطب · دروس</Text>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: { zIndex: 1000, elevation: 1000 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  // Sits below the centred mark so the mark itself never moves.
  nameBlock: { position: 'absolute', top: '50%', left: 0, right: 0, marginTop: 100, alignItems: 'center', gap: 6 },
  name: { fontFamily: 'ReadexPro-Medium', fontSize: 28, lineHeight: 48 },
  tagline: { fontFamily: 'ReadexPro-Light', fontSize: 15, lineHeight: 26 },
});
