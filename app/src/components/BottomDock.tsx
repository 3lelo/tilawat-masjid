import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, LayoutChangeEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { motion, spacing } from '../theme/tokens';
import { MiniPlayer } from './MiniPlayer';
import { useToast } from './ui/Toast';
import { haptics } from '../lib/haptics';
import { useReducedMotion } from '../hooks/useReducedMotion';

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, { active: IconName; idle: IconName }> = {
  HomeTab: { active: 'home', idle: 'home-outline' },
  ReelsTab: { active: 'videocam', idle: 'videocam-outline' },
  FavouritesTab: { active: 'heart', idle: 'heart-outline' },
  AccountTab: { active: 'person', idle: 'person-outline' },
};

const PILL_W = 60;
const PILL_H = 32;
const BAR_W = 20;
const TAB_H = 60;

/**
 * Bottom dock: floating mini-player above the tab bar.
 *
 * The active tab is marked by ONE shared indicator — a soft sage pill behind
 * the icon and a slim slate-blue bar on the top edge — that glides from the
 * previous tab to the new one (restrained easing, no bounce). It lives in its
 * own absolutely-positioned layer, so moving it never shifts layout.
 *
 * Positioning is measured, never assumed: every tab reports its real frame
 * (Yoga lays out RTL/LTR and gives physical x), and each indicator reports
 * where it actually rests. The offset is simply the difference, so it lines
 * up with the active tab in RTL and LTR alike — no direction flags, no
 * mirrored math, no reliance on how `left` is interpreted under RTL.
 */
export const BottomDock: React.FC<BottomTabBarProps> = ({ state, descriptors, navigation, insets }) => {
  const { colors } = useAppTheme();
  const { setBottomOffset } = useToast();
  const reduced = useReducedMotion();
  const bottomPad = Math.max(insets.bottom, spacing.xs);
  const count = state.routes.length;

  /** Real frames of each tab, relative to the row. */
  const [tabFrames, setTabFrames] = useState<({ x: number; width: number } | undefined)[]>([]);
  /** Where each indicator element rests with translateX = 0 (relative to the row). */
  const [rest, setRest] = useState<{ bar?: number; pill?: number }>({});
  const [pos] = useState(() => new Animated.Value(state.index));
  const placed = useRef(false);

  const measured =
    tabFrames.length === count && tabFrames.every(Boolean) && rest.bar !== undefined && rest.pill !== undefined;

  useEffect(() => {
    if (!measured) return;
    if (!placed.current || reduced) {
      pos.setValue(state.index);
      placed.current = true;
      return;
    }
    Animated.timing(pos, {
      toValue: state.index,
      duration: 320,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [state.index, measured, reduced, pos]);

  const indices = state.routes.map((_, i) => i);
  /** translateX that centres an element of width `w` (resting at `restX`) on tab i. */
  const translate = (w: number, restX: number | undefined) => {
    if (!measured || restX === undefined) return 0;
    const targets = indices.map((i) => {
      const f = tabFrames[i]!;
      return f.x + (f.width - w) / 2 - restX;
    });
    return count > 1
      ? pos.interpolate({ inputRange: indices, outputRange: targets, extrapolate: 'clamp' })
      : targets[0];
  };

  const onTabLayout = (i: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setTabFrames((prev) => {
      const cur = prev[i];
      if (cur && cur.x === x && cur.width === width) return prev;
      const next = prev.slice(0, count);
      next[i] = { x, width };
      return next;
    });
  };
  const onRestLayout = (key: 'bar' | 'pill') => (e: LayoutChangeEvent) => {
    const x = e.nativeEvent.layout.x;
    setRest((prev) => (prev[key] === x ? prev : { ...prev, [key]: x }));
  };

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      // Toasts float above the whole dock (mini-player + tabs).
      onLayout={(e) => setBottomOffset(e.nativeEvent.layout.height - bottomPad)}
    >
      <MiniPlayer />

      <View
        style={[
          styles.tabBar,
          { backgroundColor: colors.tabBarBackground, borderTopColor: colors.tabBarBorder, paddingBottom: bottomPad },
        ]}
      >
        <View style={styles.row} accessibilityRole="tablist">
          {/* Shared moving indicator — hidden until every position is measured */}
          <View pointerEvents="none" style={[styles.indicatorLayer, { opacity: measured ? 1 : 0 }]}>
            <Animated.View
              onLayout={onRestLayout('bar')}
              style={[styles.topBar, { backgroundColor: colors.blue, transform: [{ translateX: translate(BAR_W, rest.bar) }] }]}
            />
            <Animated.View
              onLayout={onRestLayout('pill')}
              style={[styles.pill, { backgroundColor: colors.sageSoft, transform: [{ translateX: translate(PILL_W, rest.pill) }] }]}
            />
          </View>

          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const { options } = descriptors[route.key];
            const label =
              typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name;
            const icon = ICONS[route.name] ?? { active: 'ellipse', idle: 'ellipse-outline' };
            const color = focused ? colors.tabBarActive : colors.tabBarInactive;

            const onPress = () => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptics.selection();
                navigation.navigate(route.name, route.params);
              }
            };
            const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={onPress}
                onLongPress={onLongPress}
                onLayout={onTabLayout(index)}
                style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]}
              >
                <View style={styles.iconSlot}>
                  <Ionicons name={focused ? icon.active : icon.idle} size={21} color={color} />
                </View>
                <Text
                  style={[
                    textStyles.label,
                    styles.label,
                    { color, fontFamily: focused ? textStyles.label.fontFamily : textStyles.meta.fontFamily },
                  ]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { paddingTop: spacing.xxs },
  tabBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.sm,
  },
  row: { flexDirection: 'row' },
  // Spans the row exactly; children rest wherever layout puts them and are measured.
  indicatorLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topBar: { position: 'absolute', top: 0, left: 0, width: BAR_W, height: 3, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  pill: { position: 'absolute', top: 8, left: 0, width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: TAB_H,
    paddingTop: 8,
    paddingBottom: 4,
  },
  iconSlot: { height: PILL_H, width: PILL_W, alignItems: 'center', justifyContent: 'center' },
  // 11pt Arabic needs ~19.3dp (1.755em) of vertical room; 20 keeps descenders whole.
  label: { marginTop: 2, lineHeight: 20 },
});
