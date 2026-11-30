import React, { useState } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { motion } from '../../theme/tokens';

/**
 * Style keys that position/size the element *within its parent*. They must
 * live on the outer Pressable — the node the parent actually lays out.
 * (On the inner view, `flex: 1` inside the Pressable's column becomes a
 * zero flex-basis that overrides `height`, collapsing e.g. dialog buttons.)
 */
const OUTER_KEYS = new Set<string>([
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
  'width', 'minWidth', 'maxWidth',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginStart', 'marginEnd',
  'marginHorizontal', 'marginVertical',
  'position', 'top', 'bottom', 'left', 'right', 'start', 'end', 'zIndex',
]);

function splitStyle(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (OUTER_KEYS.has(k) ? outer : inner)[k] = v;
  // When the outer node is stretched by flex, let the inner view fill it.
  if (outer.flex !== undefined || outer.flexGrow !== undefined) inner.flexGrow = 1;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed. Default 0.98 — felt, not seen. */
  scaleTo?: number;
  children?: React.ReactNode;
}

/**
 * Pressable with the system's single press response: a slight scale-down and
 * dim. Uses the native driver so it costs nothing on the JS thread.
 */
export const PressableScale: React.FC<PressableScaleProps> = ({
  style,
  scaleTo = 0.98,
  children,
  onPressIn,
  onPressOut,
  ...rest
}) => {
  const v = useState(() => new Animated.Value(0))[0];
  const { outer, inner } = splitStyle(style);

  const to = (toValue: number) =>
    Animated.timing(v, {
      toValue,
      duration: toValue ? motion.fast * 0.6 : motion.fast,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();

  return (
    <Pressable
      {...rest}
      style={outer}
      onPressIn={(e) => {
        to(1);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(0);
        onPressOut?.(e);
      }}
    >
      <Animated.View
        style={[
          inner,
          {
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
};
