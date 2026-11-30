import React, { useState } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { motion } from '../../theme/tokens';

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
          style,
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
