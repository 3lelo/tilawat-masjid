import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, PanResponder, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { usePlayerSheet } from '../context/PlayerSheetContext';
import { textStyles } from '../theme/typography';
import { radius, sizes, spacing, floating } from '../theme/tokens';
import { CoverArt } from './CoverArt';
import { Equalizer } from './ui/Equalizer';
import { haptics } from '../lib/haptics';

/**
 * Floating mini-player, docked above the tabs.
 *  - Tap → open the full player.
 *  - Swipe up → the full player follows the finger; release past a threshold
 *    (or with an upward flick) to open, otherwise it settles back.
 *  - It fades out as the sheet rises, so the two read as one surface.
 */
export const MiniPlayer: React.FC = () => {
  const { colors } = useAppTheme();
  const { sheetY, screenHeight, setPeeking } = usePlayerSheet();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    position,
    duration,
    togglePlayPause,
    openFullPlayer,
    dismissMiniPlayer,
    isMiniPlayerDismissed,
  } = useAudioPlayer();

  const openRef = useRef(openFullPlayer);
  useEffect(() => {
    openRef.current = openFullPlayer;
  }, [openFullPlayer]);

  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const pan = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy < -8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => setPeeking(true),
      onPanResponderMove: (_, g) => {
        sheetY.setValue(Math.max(0, screenHeight + Math.min(0, g.dy) * 1.1));
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy < -90 || g.vy < -0.5) {
          openRef.current();
        } else {
          Animated.spring(sheetY, { toValue: screenHeight, damping: 26, stiffness: 260, useNativeDriver: true }).start(() =>
            setPeeking(false)
          );
        }
      },
      onPanResponderTerminate: () => {
        Animated.timing(sheetY, { toValue: screenHeight, duration: 160, useNativeDriver: true }).start(() => setPeeking(false));
      },
    })
  )[0];

  if (!currentTrack || isMiniPlayerDismissed) {
    return null;
  }

  const progress = duration > 0 ? Math.min(1, position / duration) : 0;
  const fade = sheetY.interpolate({
    inputRange: [screenHeight * 0.65, screenHeight],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        styles.card,
        floating(colors.shadow),
        { backgroundColor: colors.dock, borderColor: colors.border, opacity: fade },
      ]}
    >
      {/* Tiny grabber: hints that the card can be pulled up */}
      <View style={[styles.grabber, { backgroundColor: colors.border }]} />
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            haptics.light();
            openFullPlayer();
          }}
          style={({ pressed }) => [styles.body, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`فتح المشغّل: ${currentTrack.title}`}
          accessibilityHint="اسحب للأعلى أو اضغط لفتح المشغّل الكامل"
        >
          <View>
            <CoverArt seed={currentTrack.folder_id} size={sizes.rowArt} radius={radius.sm} compact />
            {isPlaying && (
              <View style={[styles.eq, { backgroundColor: colors.primary }]}>
                <Equalizer color={colors.textInverse} playing size={10} />
              </View>
            )}
          </View>
          <View style={styles.textColumn}>
            <Text style={[textStyles.itemStrong, styles.title, { color: colors.text }]} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            {!!currentTrack.speaker && (
              <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                {currentTrack.speaker}
              </Text>
            )}
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            haptics.light();
            togglePlayPause();
          }}
          style={({ pressed }) => [
            styles.playButton,
            { backgroundColor: colors.primary },
            pressed && { opacity: 0.85, transform: [{ scale: 0.95 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
        >
          <Ionicons
            name={isBuffering ? 'ellipsis-horizontal' : isPlaying ? 'pause' : 'play'}
            size={20}
            color={colors.textInverse}
            style={!isPlaying && !isBuffering ? styles.playIconNudge : undefined}
          />
        </Pressable>

        <Pressable
          onPress={dismissMiniPlayer}
          style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel="إخفاء المشغّل المصغّر"
          hitSlop={4}
        >
          <Ionicons name="close" size={20} color={colors.textFaint} />
        </Pressable>
      </View>

      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { backgroundColor: colors.blue, width: `${progress * 100}%` }]} />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: sizes.dockInset,
    marginBottom: spacing.xs,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  grabber: { position: 'absolute', top: 4, alignSelf: 'center', width: 28, height: 3, borderRadius: 2, opacity: 0.8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: sizes.miniPlayer,
    paddingHorizontal: spacing.xs,
    gap: spacing.xxs,
  },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: sizes.touch },
  eq: {
    position: 'absolute',
    bottom: -3,
    end: -3,
    width: 20,
    height: 20,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textColumn: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, lineHeight: 24 },
  playButton: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Optical centring; a transform because margins mirror under forced RTL.
  playIconNudge: { transform: [{ translateX: 1.5 }] },
  iconButton: { width: 40, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center' },
  track: { height: 2, marginHorizontal: spacing.md, marginBottom: 6, borderRadius: 1, overflow: 'hidden', direction: 'ltr' },
  fill: { height: 2, borderRadius: 1 },
});
