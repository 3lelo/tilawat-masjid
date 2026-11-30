import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { G, Defs, Pattern, Rect, Polygon, Line } from 'react-native-svg';

interface IslamicPatternProps {
  color: string;
  opacity?: number;
  /** Tile size in dp. */
  tile?: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
}

let patternSeq = 0;

/**
 * Low-opacity lattice of 8-point stars joined by fine lines.
 * Meant to be barely visible — a texture, never decoration that competes
 * with content. Keep opacity in the 0.04–0.1 range.
 */
export const IslamicPattern: React.FC<IslamicPatternProps> = ({
  color,
  opacity = 0.06,
  tile = 56,
  style,
  pointerEvents = 'none',
}) => {
  // Unique id per instance: several patterns can be mounted at once.
  const id = React.useMemo(() => `lattice-${++patternSeq}`, []);
  const s = tile / 56;

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents={pointerEvents}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={tile} height={tile} patternUnits="userSpaceOnUse">
            <G fill="none" stroke={color} strokeWidth={0.7} opacity={opacity} transform={`scale(${s})`}>
              <Polygon
                transform="translate(4 4)"
                points="36,24 31.4,28.6 31.4,31.4 28.6,31.4 24,36 19.4,31.4 16.6,31.4 16.6,28.6 12,24 16.6,19.4 16.6,16.6 19.4,16.6 24,12 28.6,16.6 31.4,16.6 31.4,19.4"
              />
              <Line x1="40" y1="28" x2="56" y2="28" />
              <Line x1="0" y1="28" x2="16" y2="28" />
              <Line x1="28" y1="0" x2="28" y2="16" />
              <Line x1="28" y1="40" x2="28" y2="56" />
            </G>
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
};
