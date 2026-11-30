import React from 'react';
import { View, Image, ViewStyle } from 'react-native';
import Svg, { Rect, Path, Polygon, Circle, G, Line } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';

/**
 * Generated collection / recording artwork.
 * Each seed (folder id, audio id…) maps to one of four calm geometric covers
 * so a collection always looks the same. A real `imageUrl` wins when present.
 */

// 8-point star (octagram) in a 48×48 box.
export const STAR_POINTS =
  '36,24 31.4,28.6 31.4,31.4 28.6,31.4 24,36 19.4,31.4 16.6,31.4 16.6,28.6 12,24 16.6,19.4 16.6,16.6 19.4,16.6 24,12 28.6,16.6 31.4,16.6 31.4,19.4';

export type CoverVariant = 'sage' | 'mist' | 'forest' | 'pale';
const VARIANTS: CoverVariant[] = ['sage', 'mist', 'forest', 'pale'];

export function variantForSeed(seed?: string | null): CoverVariant {
  if (!seed) return 'sage';
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return VARIANTS[h % VARIANTS.length];
}

interface CoverArtProps {
  seed?: string | null;
  variant?: CoverVariant;
  size: number;
  radius?: number;
  imageUrl?: string | null;
  /** Small glyph-only version for list rows / mini-player. */
  compact?: boolean;
  style?: ViewStyle;
}

export const CoverArt: React.FC<CoverArtProps> = ({
  seed,
  variant,
  size,
  radius,
  imageUrl,
  compact,
  style,
}) => {
  const { isDark } = useAppTheme();
  const r = radius ?? Math.round(size * 0.19);
  const v = variant ?? variantForSeed(seed);

  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={[{ width: size, height: size, borderRadius: r }, style as any]}
        resizeMode="cover"
      />
    );
  }

  const p = palette(v, isDark);

  return (
    <View style={[{ width: size, height: size, borderRadius: r, overflow: 'hidden' }, style]}>
      <Svg width={size} height={size} viewBox="0 0 96 96">
        <Rect width="96" height="96" fill={p.bg} />
        {v === 'sage' && (
          <>
            {!compact && (
              <G opacity={0.5} fill="none" stroke={p.line} strokeWidth={0.7}>
                <Polygon points={STAR_POINTS} transform="translate(19.2 1.2) scale(1.2)" />
              </G>
            )}
            <Path d="M28 96 V64 C28 50 37 42 48 36 C59 42 68 50 68 64 V96 Z" fill={p.solid} opacity={0.88} />
          </>
        )}
        {v === 'mist' && (
          <G fill="none" stroke={p.line} strokeWidth={compact ? 2.4 : 1} opacity={0.6}>
            <Circle cx="48" cy="48" r="30" />
            <Circle cx="48" cy="48" r="16" />
            {!compact && <Polygon points={STAR_POINTS} transform="translate(9.6 9.6) scale(1.6)" />}
          </G>
        )}
        {v === 'forest' && (
          <>
            {!compact && (
              <G stroke={p.line} strokeWidth={1} opacity={0.35} fill="none">
                <Path d="M18 96 V52 C18 30 32 18 48 10 C64 18 78 30 78 52 V96" />
                <Path d="M30 96 V56 C30 40 39 30 48 25 C57 30 66 40 66 56 V96" />
              </G>
            )}
            <G stroke={p.line} strokeWidth={compact ? 6 : 3} strokeLinecap="round">
              <Line x1="38" y1={compact ? 42 : 66} x2="38" y2={compact ? 54 : 78} />
              <Line x1="48" y1={compact ? 34 : 60} x2="48" y2={compact ? 62 : 84} />
              <Line x1="58" y1={compact ? 40 : 68} x2="58" y2={compact ? 56 : 76} />
            </G>
          </>
        )}
        {v === 'pale' && (
          <G fill="none" stroke={p.line} strokeWidth={compact ? 2 : 0.9} opacity={0.75}>
            {compact ? (
              <Polygon points={STAR_POINTS} transform="translate(0 0) scale(2)" />
            ) : (
              <>
                <Polygon points={STAR_POINTS} transform="translate(2.4 2.4) scale(0.9)" />
                <Polygon points={STAR_POINTS} transform="translate(50.4 2.4) scale(0.9)" />
                <Polygon points={STAR_POINTS} transform="translate(2.4 50.4) scale(0.9)" />
                <Polygon points={STAR_POINTS} transform="translate(50.4 50.4) scale(0.9)" />
              </>
            )}
          </G>
        )}
      </Svg>
    </View>
  );
};

function palette(v: CoverVariant, dark: boolean) {
  if (dark) {
    switch (v) {
      case 'sage': return { bg: '#26362D', line: '#A9C9B6', solid: '#6E9581' };
      case 'mist': return { bg: '#1F2B37', line: '#A9C1D8', solid: '#8AA8C4' };
      case 'forest': return { bg: '#3A5A49', line: '#E7F0E9', solid: '#E7F0E9' };
      case 'pale': return { bg: '#202C26', line: '#8FB49F', solid: '#8FB49F' };
    }
  }
  switch (v) {
    case 'sage': return { bg: '#DDE9E0', line: '#456B57', solid: '#456B57' };
    case 'mist': return { bg: '#E2ECF5', line: '#4F7091', solid: '#4F7091' };
    case 'forest': return { bg: '#456B57', line: '#E7F0E9', solid: '#E7F0E9' };
    case 'pale': return { bg: '#EEF3EF', line: '#739783', solid: '#739783' };
  }
}
