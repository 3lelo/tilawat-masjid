import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';
import { IslamicPattern } from '../theme/IslamicPattern';

interface ScreenBackgroundProps extends ViewProps {
  showPattern?: boolean;
  /** Tint of the top wash: sage (default) or mist blue. */
  wash?: 'sage' | 'mist' | 'none';
  washHeight?: number;
}

/**
 * Screen ground: flat background with a soft tinted wash and the star
 * lattice fading out under the header. The pattern never runs behind the
 * content lists.
 */
export const ScreenBackground: React.FC<ScreenBackgroundProps> = ({
  children,
  style,
  showPattern = true,
  wash = 'sage',
  washHeight = 300,
  ...rest
}) => {
  const { colors } = useAppTheme();
  const top = wash === 'mist' ? colors.blueSoft : colors.sageWash;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }, style]} {...rest}>
      {wash !== 'none' && (
        <View style={[styles.wash, { height: washHeight }]} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="screen-wash" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={top} stopOpacity={1} />
                <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#screen-wash)" />
          </Svg>
          {showPattern && <IslamicPattern color={colors.patternFill} opacity={colors.patternOpacity * 1.4} />}
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="screen-wash-fade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.35" stopColor={colors.background} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#screen-wash-fade)" />
          </Svg>
        </View>
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  wash: { position: 'absolute', top: 0, left: 0, right: 0 },
});
