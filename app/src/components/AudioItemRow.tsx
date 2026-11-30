import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { AudioFile } from '../lib/supabase';
import { textStyles } from '../theme/typography';
import { radius, sizes, spacing } from '../theme/tokens';
import { formatDuration, formatArabicDate, getDayParts } from '../lib/formatters';
import { CoverArt } from './CoverArt';
import { Equalizer } from './ui/Equalizer';
import { PressableScale } from './ui/PressableScale';
import { IconButton } from './ui/IconButton';
import { SwipeableRow, SwipeAction } from './ui/SwipeableRow';
import { haptics } from '../lib/haptics';

export type RowLeading = 'art' | 'number' | 'date';

interface AudioItemRowProps {
  audio: AudioFile;
  isCurrent?: boolean;
  isPlaying?: boolean;
  isFavourite?: boolean;
  onPress: () => void;
  /** Only rendered for the current track (the only one the player can toggle). */
  onToggleFavourite?: () => void;
  /** Long-press / "more" handler — opens the contextual action sheet. */
  onMore?: () => void;
  /** Optional swipe-to-reveal action. */
  swipeAction?: SwipeAction;
  leading?: RowLeading;
  index?: number;
  /** 0–1 listened progress. */
  progress?: number;
  downloaded?: boolean;
  /** Extra metadata shown after the speaker (e.g. collection name). */
  context?: string;
  hideDate?: boolean;
  selected?: boolean;
}

/**
 * Audio row: title first, then speaker · date, then duration. Playback state
 * reads from the leading slot (artwork / number / date tile becomes a gently
 * moving equalizer) instead of a repeated play icon on every row.
 */
export const AudioItemRow: React.FC<AudioItemRowProps> = React.memo(
  function AudioItemRow({
    audio,
    isCurrent = false,
    isPlaying = false,
    isFavourite = false,
    onPress,
    onToggleFavourite,
    onMore,
    swipeAction,
    leading = 'art',
    index,
    progress,
    downloaded,
    context,
    hideDate,
    selected,
  }: AudioItemRowProps) {
    const { colors } = useAppTheme();
    const active = isCurrent;

    const metaParts = [audio.speaker, context, hideDate ? null : formatArabicDate(audio.recorded_at)].filter(
      Boolean
    ) as string[];
    const meta = active ? (isPlaying ? 'يُشغَّل الآن' : 'متوقف مؤقتاً') : metaParts.join(' · ');

    const renderLeading = () => {
      if (leading === 'number') {
        return (
          <View style={styles.numberSlot}>
            {active ? (
              <Equalizer color={colors.blue} playing={isPlaying} />
            ) : (
              <Text style={[textStyles.duration, { color: colors.textFaint, fontSize: 13 }]}>{(index ?? 0) + 1}</Text>
            )}
          </View>
        );
      }
      if (leading === 'date') {
        const d = getDayParts(audio.recorded_at);
        return (
          <View
            style={[
              styles.dateTile,
              {
                backgroundColor: active ? colors.blueSoft : colors.surface,
                borderColor: active ? colors.blueSoft : colors.border,
              },
            ]}
          >
            {active ? (
              <Equalizer color={colors.blueText} playing={isPlaying} size={16} />
            ) : (
              <>
                <Text style={[textStyles.itemStrong, styles.dayNum, { color: colors.text }]}>{d.day}</Text>
                <Text style={[textStyles.label, { color: colors.textMuted, fontSize: 10, lineHeight: 13 }]} numberOfLines={1}>
                  {d.weekday}
                </Text>
              </>
            )}
          </View>
        );
      }
      return active ? (
        <View style={[styles.art, { backgroundColor: colors.primary }]}>
          <Equalizer color={colors.textInverse} playing={isPlaying} />
        </View>
      ) : (
        <CoverArt seed={audio.folder_id} size={sizes.rowArt} radius={radius.sm} compact />
      );
    };

    return (
      <SwipeableRow action={swipeAction}>
        <PressableScale
          onPress={onPress}
          onLongPress={
            onMore
              ? () => {
                  haptics.medium();
                  onMore();
                }
              : undefined
          }
          delayLongPress={350}
          scaleTo={0.99}
          accessibilityRole="button"
          accessibilityLabel={`${audio.title}، ${metaParts.join('، ')}، المدة ${formatDuration(audio.duration_seconds)}`}
          accessibilityHint={onMore ? 'اضغط مطولاً لعرض الخيارات' : undefined}
          accessibilityState={{ selected: active }}
          style={[
            styles.row,
            { backgroundColor: active || selected ? colors.sageWash : colors.background },
          ]}
        >
          {renderLeading()}

          <View style={styles.textCol}>
            <Text
              style={[active ? textStyles.itemStrong : textStyles.item, { color: active ? colors.primary : colors.text }]}
              numberOfLines={1}
            >
              {audio.title}
            </Text>
            {typeof progress === 'number' && progress > 0 && !active ? (
              <View style={styles.progressRow}>
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: colors.blue, width: `${Math.min(1, progress) * 100}%` }]} />
                </View>
              </View>
            ) : (
              <View style={styles.metaRow}>
                {downloaded && !active && <Ionicons name="checkmark-circle" size={13} color={colors.primaryLight} />}
                <Text style={[textStyles.meta, styles.flexShrink, { color: active ? colors.blueText : colors.textMuted }]} numberOfLines={1}>
                  {meta}
                </Text>
              </View>
            )}
          </View>

          <Text style={[textStyles.duration, { color: colors.textMuted }]}>{formatDuration(audio.duration_seconds)}</Text>

          {active && onToggleFavourite ? (
            <IconButton
              icon={isFavourite ? 'heart' : 'heart-outline'}
              onPress={onToggleFavourite}
              accessibilityLabel={isFavourite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              color={colors.primary}
              iconSize={20}
              size={40}
            />
          ) : onMore ? (
            <IconButton
              icon="ellipsis-vertical"
              onPress={onMore}
              accessibilityLabel="خيارات التسجيل"
              color={colors.textFaint}
              iconSize={18}
              size={40}
            />
          ) : (
            <View style={styles.trailingSpacer} />
          )}
        </PressableScale>
      </SwipeableRow>
    );
  }
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 64,
    paddingVertical: spacing.xs,
    paddingStart: spacing.xs,
    paddingEnd: spacing.xxs,
    borderRadius: radius.lg,
  },
  art: {
    width: sizes.rowArt,
    height: sizes.rowArt,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberSlot: { width: 32, alignItems: 'center', justifyContent: 'center' },
  dateTile: {
    width: 48,
    height: 52,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: { fontSize: 17, lineHeight: 20 },
  textCol: { flex: 1, minWidth: 0, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flexShrink: { flexShrink: 1 },
  progressRow: { height: 18, justifyContent: 'center' },
  progressTrack: { height: 3, borderRadius: 2, overflow: 'hidden', direction: 'ltr' },
  progressFill: { height: 3, borderRadius: 2 },
  trailingSpacer: { width: spacing.xxs },
});
