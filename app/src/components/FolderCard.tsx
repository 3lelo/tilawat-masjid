import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { Folder } from '../lib/supabase';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';
import { CoverArt, variantForSeed } from './CoverArt';
import { PressableScale } from './ui/PressableScale';
import { haptics } from '../lib/haptics';

export type FolderCardVariant = 'tile' | 'year' | 'compact' | 'row';

interface FolderCardProps {
  folder: Folder;
  onPress: () => void;
  onLongPress?: () => void;
  variant?: FolderCardVariant;
  /** Width for 'tile' / 'compact'. */
  width?: number;
  /** Secondary line, e.g. "مجموعة" or a count. */
  caption?: string;
}

/**
 * Folders are presented as collections, not directories:
 *  - tile:    album-style cover in a grid (root collections)
 *  - year:    tall arch tile with the year as the hero (year archives)
 *  - compact: small card for nested sub-collections
 *  - row:     list row (search results)
 */
export const FolderCard: React.FC<FolderCardProps> = ({
  folder,
  onPress,
  onLongPress,
  variant = 'row',
  width,
  caption,
}) => {
  const { colors, isDark } = useAppTheme();
  const isYear = folder.type === 'year_month';
  const label = caption ?? (isYear ? 'أرشيف سنوي' : 'مجموعة');

  const longPress = onLongPress
    ? () => {
        haptics.medium();
        onLongPress();
      }
    : undefined;

  const a11y = {
    accessibilityRole: 'button' as const,
    accessibilityLabel: `${folder.name}، ${label}`,
    accessibilityHint: onLongPress ? 'اضغط مطولاً لعرض الخيارات' : undefined,
  };

  if (variant === 'year') {
    const v = variantForSeed(folder.id);
    const tone =
      v === 'forest' || v === 'sage'
        ? { bg: isDark ? '#3A5A49' : colors.primary, fg: '#F1F5F2', sub: isDark ? '#CFE0D4' : '#CFE0D4', line: '#E7F0E9' }
        : v === 'mist'
          ? { bg: isDark ? '#1F2B37' : '#E2ECF5', fg: colors.text, sub: colors.blueText, line: colors.blueText }
          : { bg: colors.sageSoft, fg: colors.text, sub: colors.primary, line: colors.primary };
    return (
      <PressableScale onPress={onPress} onLongPress={longPress} {...a11y} style={[styles.yearTile, { backgroundColor: tone.bg }]}>
        <Svg width={132} height={168} style={StyleSheet.absoluteFill}>
          <G fill="none" stroke={tone.line} strokeWidth={0.8} opacity={0.3}>
            <Path d="M20 168 V72 C20 42 40 24 66 14 C92 24 112 42 112 72 V168" />
            <Path d="M36 168 V78 C36 56 50 42 66 34 C82 42 96 56 96 78 V168" />
          </G>
        </Svg>
        <Text style={[styles.yearText, { color: tone.fg }]} numberOfLines={1} adjustsFontSizeToFit>
          {folder.name}
        </Text>
        <Text style={[textStyles.meta, { color: tone.sub }]} numberOfLines={1}>
          {label}
        </Text>
      </PressableScale>
    );
  }

  if (variant === 'tile') {
    const w = width ?? 160;
    return (
      <PressableScale onPress={onPress} onLongPress={longPress} {...a11y} style={[styles.tile, { width: w }]}>
        <CoverArt seed={folder.id} size={w} radius={radius.lg} imageUrl={folder.cover_image_url} />
        <View style={styles.tileText}>
          <Text style={[textStyles.itemStrong, { color: colors.text }]} numberOfLines={2}>
            {folder.name}
          </Text>
          <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </PressableScale>
    );
  }

  if (variant === 'compact') {
    const w = width ?? 150;
    const v = variantForSeed(folder.id);
    const archFill =
      v === 'mist' ? [colors.blueSoft, isDark ? '#2C3D4E' : '#C7D7E6'] : [colors.sageSoft, isDark ? '#35493E' : '#C9DBCF'];
    return (
      <PressableScale onPress={onPress} onLongPress={longPress} {...a11y} style={[styles.compact, { width: w }]}>
        <View style={[styles.compactCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {folder.cover_image_url ? (
            <CoverArt seed={folder.id} size={w} radius={0} imageUrl={folder.cover_image_url} style={StyleSheet.absoluteFill as any} />
          ) : (
            <Svg width={w} height={92} style={StyleSheet.absoluteFill}>
              {/* Arch silhouettes tucked into the start (right) corner */}
              <Path d={`M${w - 52} 92 V54 C${w - 52} 38 ${w - 42} 28 ${w - 30} 22 C${w - 18} 28 ${w - 8} 38 ${w - 8} 54 V92`} fill={archFill[0]} />
              <Path d={`M${w - 44} 92 V58 C${w - 44} 46 ${w - 37} 38 ${w - 30} 34 C${w - 23} 38 ${w - 16} 46 ${w - 16} 58 V92`} fill={archFill[1]} />
            </Svg>
          )}
          <View style={styles.compactIcon}>
            <Ionicons name={folder.type === 'year_month' ? 'calendar-outline' : 'albums-outline'} size={18} color={colors.textMuted} />
          </View>
        </View>
        <Text style={[textStyles.itemStrong, { color: colors.text, fontSize: 14 }]} numberOfLines={1}>
          {folder.name}
        </Text>
      </PressableScale>
    );
  }

  // row
  return (
    <PressableScale onPress={onPress} onLongPress={longPress} {...a11y} scaleTo={0.99} style={styles.row}>
      <CoverArt seed={folder.id} size={48} radius={radius.sm} imageUrl={folder.cover_image_url} compact />
      <View style={styles.rowText}>
        <Text style={[textStyles.itemStrong, { color: colors.text }]} numberOfLines={1}>
          {folder.name}
        </Text>
        <Text style={[textStyles.meta, { color: isYear ? colors.blueText : colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {/* Forward in RTL points left */}
      <Ionicons name="chevron-back" size={18} color={colors.textFaint} />
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  yearTile: {
    width: 132,
    height: 168,
    borderTopLeftRadius: 66,
    borderTopRightRadius: 66,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  yearText: {
    fontFamily: textStyles.pageTitle.fontFamily,
    fontSize: 28,
    lineHeight: 48,
    fontVariant: ['tabular-nums'],
  },
  tile: { gap: spacing.sm },
  tileText: { gap: 2 },
  compact: { gap: spacing.xs },
  compactCard: {
    height: 92,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // `end` = the left side under RTL, opposite the arches.
  compactIcon: { position: 'absolute', bottom: spacing.sm, end: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 64,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
});
