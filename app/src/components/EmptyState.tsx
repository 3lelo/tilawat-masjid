import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Path, Line, Circle, G, Polygon } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { spacing } from '../theme/tokens';
import { Button } from './ui/Button';
import { STAR_POINTS } from './CoverArt';

export type EmptyKind = 'empty' | 'search' | 'offline' | 'audio' | 'favourites' | 'start';

interface EmptyStateProps {
  /** Pattern illustration. Falls back to 'empty'. */
  kind?: EmptyKind;
  /** Legacy: an icon name maps onto a kind. */
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

function kindFromIcon(icon?: string): EmptyKind {
  if (!icon) return 'empty';
  if (icon.startsWith('search')) return icon === 'search' ? 'start' : 'search';
  if (icon.startsWith('heart')) return 'favourites';
  if (icon.startsWith('cloud') || icon.startsWith('wifi')) return 'offline';
  return 'empty';
}

/** Calm, illustrated empty/error states built from the geometric motifs. */
export const EmptyState: React.FC<EmptyStateProps> = ({
  kind,
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => {
  const { colors } = useAppTheme();
  const k = kind ?? kindFromIcon(icon);

  const sage = colors.primaryLight;
  const blue = colors.blue;

  const art = () => {
    switch (k) {
      case 'search':
      case 'start':
        return (
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Rect width="96" height="96" rx="28" fill={colors.blueSoft} />
            <Circle cx="44" cy="44" r="16" fill="none" stroke={blue} strokeWidth="1.8" />
            <Path d="m56 56 12 12" stroke={blue} strokeWidth="1.8" strokeLinecap="round" />
            {k === 'search' && (
              <Polygon points={STAR_POINTS} transform="translate(33.2 33.2) scale(0.45)" fill="none" stroke={blue} strokeWidth="2" />
            )}
          </Svg>
        );
      case 'offline':
        return (
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Rect width="96" height="96" rx="28" fill={colors.surfaceSecondary} />
            <Path d="M26 44c12-11 32-11 44 0M33 52c8-7 22-7 30 0M41 60c4-3 10-3 14 0" fill="none" stroke={sage} strokeWidth="1.8" strokeLinecap="round" />
            <Circle cx="48" cy="68" r="2.5" fill={sage} />
            <Line x1="28" y1="26" x2="68" y2="74" stroke={colors.danger} strokeWidth="1.6" strokeLinecap="round" opacity={0.7} />
          </Svg>
        );
      case 'audio':
        return (
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Rect width="96" height="96" rx="28" fill={colors.dangerSoft} />
            <G stroke={colors.danger} strokeWidth="2.4" strokeLinecap="round" opacity={0.8}>
              <Line x1="34" y1="44" x2="34" y2="52" />
              <Line x1="42" y1="38" x2="42" y2="58" />
              <Line x1="50" y1="46" x2="50" y2="50" />
              <Line x1="58" y1="40" x2="58" y2="56" />
            </G>
            <Line x1="30" y1="68" x2="66" y2="68" stroke={colors.danger} strokeWidth="1.6" strokeDasharray="2 4" strokeLinecap="round" />
          </Svg>
        );
      case 'favourites':
        return (
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Rect width="96" height="96" rx="28" fill={colors.sageSoft} />
            <Polygon points={STAR_POINTS} transform="translate(14.4 14.4) scale(1.4)" fill="none" stroke={sage} strokeWidth="0.8" opacity={0.6} />
            <Path d="M48 64s-14-8.8-14-20a8 8 0 0 1 14-5.2A8 8 0 0 1 62 44c0 11.2-14 20-14 20z" fill="none" stroke={colors.primary} strokeWidth="1.8" strokeLinejoin="round" />
          </Svg>
        );
      default:
        return (
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Rect width="96" height="96" rx="28" fill={colors.sageSoft} />
            <Path d="M30 80 V48 C30 34 38 26 48 20 C58 26 66 34 66 48 V80" fill="none" stroke={sage} strokeWidth="1.6" strokeDasharray="3 4" />
            <Line x1="22" y1="80" x2="74" y2="80" stroke={sage} strokeWidth="1.6" strokeLinecap="round" />
          </Svg>
        );
    }
  };

  return (
    <View style={styles.container} accessibilityRole="summary">
      {art()}
      <Text style={[textStyles.section, styles.center, { color: colors.text, fontSize: 16 }]}>{title}</Text>
      {description ? (
        <Text style={[textStyles.body, styles.center, { color: colors.textMuted }]}>{description}</Text>
      ) : null}
      {(actionLabel || secondaryLabel) && (
        <View style={styles.actions}>
          {actionLabel && <Button label={actionLabel} onPress={onAction} compact />}
          {secondaryLabel && <Button label={secondaryLabel} onPress={onSecondary} variant="secondary" compact />}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  center: { textAlign: 'center', writingDirection: 'rtl' },
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
});
