import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  PanResponder,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';
import { useAudioPlayer, RepeatMode, SleepTimerOption } from '../context/AudioPlayerContext';
import { useAuth } from '../context/AuthContext';
import { usePlayerSheet } from '../context/PlayerSheetContext';
import { useLibraryActions } from '../context/LibraryActionsContext';
import { useToast } from './ui/Toast';
import { IslamicPattern } from '../theme/IslamicPattern';
import { textStyles } from '../theme/typography';
import { motion, radius, spacing } from '../theme/tokens';
import { formatArabicDate, formatDuration } from '../lib/formatters';
import { haptics } from '../lib/haptics';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { IconButton } from './ui/IconButton';
import { BottomSheet, SheetOption } from './ui/BottomSheet';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { PressableScale } from './ui/PressableScale';
import { SeekBar } from './player/SeekBar';
import { PlayerArtwork } from './player/PlayerArtwork';

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5, 2.0];
const SLEEP_OPTIONS: { label: string; value: SleepTimerOption }[] = [
  { label: 'إيقاف المؤقّت', value: null },
  { label: '١٥ دقيقة', value: 15 },
  { label: '٣٠ دقيقة', value: 30 },
  { label: 'ساعة', value: 60 },
  { label: 'عند نهاية التسجيل', value: 'end_of_file' },
];
const REPEAT_LABEL: Record<RepeatMode, string> = {
  off: 'بلا تكرار',
  repeat_one: 'تكرار التسجيل',
  repeat_folder: 'تكرار المجموعة',
};

/**
 * Full player. Rendered as an overlay sheet (not a Modal) so it shares one
 * continuous position with the mini-player:
 *  - swipe the mini-player up / tap it → sheet follows and opens
 *  - swipe down anywhere outside the seek bar & artwork → collapses
 *  - Android back → collapses
 */
export const FullPlayerModal: React.FC = () => {
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const toast = useToast();
  const { sheetY, screenHeight, peeking, setPeeking } = usePlayerSheet();
  const { isDownloaded, downloadingId, download, confirmRemove, warnIfOffline } = useLibraryActions();
  const {
    currentTrack,
    queue,
    isPlaying,
    isBuffering,
    position,
    duration,
    playbackSpeed,
    repeatMode,
    sleepTimer,
    sleepTimerRemainingSeconds,
    isFullPlayerVisible,
    isFavourite,
    closeFullPlayer,
    togglePlayPause,
    seekTo,
    skipForward15,
    skipBackward15,
    skipToNext,
    skipToPrevious,
    setPlaybackSpeed,
    setRepeatMode,
    setSleepTimer,
    toggleFavourite,
  } = useAudioPlayer();

  const [mounted, setMounted] = useState(false);
  const [sheet, setSheet] = useState<'speed' | 'sleep' | null>(null);
  const [loginPrompt, setLoginPrompt] = useState(false);
  // Mount as soon as it opens (render-time update, no extra effect pass).
  if (isFullPlayerVisible && !mounted) setMounted(true);
  const closeRef = useRef(closeFullPlayer);
  useEffect(() => {
    closeRef.current = closeFullPlayer;
  }, [closeFullPlayer]);

  // Open / close animation driven by the context flag.
  useEffect(() => {
    if (isFullPlayerVisible) {
      setPeeking(false);
      haptics.medium();
      toast.setPlayerOpen(true);
      if (reduced) {
        sheetY.setValue(0);
      } else {
        Animated.spring(sheetY, { toValue: 0, damping: 30, stiffness: 240, mass: 1, useNativeDriver: true }).start();
      }
    } else if (mounted) {
      toast.setPlayerOpen(false);
      Animated.timing(sheetY, {
        toValue: screenHeight,
        duration: reduced ? 0 : motion.slow,
        easing: motion.easing,
        useNativeDriver: true,
      }).start(({ finished }) => finished && setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullPlayerVisible]);

  // Android hardware / gesture back collapses the player.
  useEffect(() => {
    if (!isFullPlayerVisible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, [isFullPlayerVisible]);

  // Swipe-down-to-collapse on the sheet body.
  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const pan = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 10 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_, g) => sheetY.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 140 || g.vy > 0.9) {
          closeRef.current();
        } else {
          Animated.spring(sheetY, { toValue: 0, damping: 26, stiffness: 260, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(sheetY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  )[0];

  if (!currentTrack || (!mounted && !peeking && !isFullPlayerVisible)) return null;

  const index = queue.findIndex((q) => q.id === currentTrack.id);
  const canNext = index >= 0 && index < queue.length - 1;
  const canPrevious = queue.length > 0;
  const downloaded = isDownloaded(currentTrack.id);
  const downloading = downloadingId === currentTrack.id;

  const artSize = Math.min(width - spacing.gutter * 2 - 20, height * 0.4, 360);

  const handleFavourite = async () => {
    if (!user) {
      setLoginPrompt(true);
      return;
    }
    // Favourites sync to the server for signed-in users.
    if (warnIfOffline()) return;
    haptics.light();
    const now = await toggleFavourite();
    toast.show({ kind: 'success', icon: now ? 'heart' : 'heart-outline', message: now ? 'أُضيف إلى المفضلة' : 'أُزيل من المفضلة' });
  };

  const cycleRepeatMode = () => {
    const modes: RepeatMode[] = ['off', 'repeat_one', 'repeat_folder'];
    const next = modes[(modes.indexOf(repeatMode) + 1) % modes.length];
    haptics.selection();
    setRepeatMode(next);
  };

  const onPlayPause = () => {
    haptics.light();
    togglePlayPause();
  };

  const sleepActive = sleepTimer !== null;
  const sleepText =
    sleepTimer === 'end_of_file'
      ? 'نهاية التسجيل'
      : sleepTimerRemainingSeconds
        ? formatDuration(sleepTimerRemainingSeconds)
        : 'المؤقّت';

  const meta = [currentTrack.speaker, currentTrack.recorded_at ? formatArabicDate(currentTrack.recorded_at) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <Animated.View
      style={[styles.sheet, { transform: [{ translateY: sheetY }] }]}
      accessibilityViewIsModal
      importantForAccessibility="yes"
    >
      {/* Ground: tonal gradient + whisper of lattice */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="player-bg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={isDark ? '#1E2B24' : '#DCE8E0'} />
              <Stop offset="0.55" stopColor={isDark ? '#17211C' : '#EEF3F2'} />
              <Stop offset="1" stopColor={colors.background} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#player-bg)" />
        </Svg>
        <IslamicPattern color={colors.patternFill} opacity={colors.patternOpacity} />
      </View>

      <View
        {...pan.panHandlers}
        style={[styles.body, { paddingTop: insets.top + spacing.xxs, paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.xs }]}
      >
        {/* Grabber: visual cue that the sheet can be swiped down */}
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />

        <View style={styles.topBar}>
          <IconButton icon="chevron-down" accessibilityLabel="تصغير المشغّل" onPress={closeFullPlayer} size={48} iconSize={24} />
          <View style={styles.topCenter}>
            <Text style={[textStyles.meta, { color: colors.textMuted, fontSize: 11 }]}>يُشغَّل الآن</Text>
            {queue.length > 1 && index >= 0 && (
              <Text style={[textStyles.overline, { color: colors.text }]}>
                {index + 1} من {queue.length}
              </Text>
            )}
          </View>
          {downloading ? (
            <View style={styles.topAction}>
              <ActivityIndicator size="small" color={colors.blue} />
            </View>
          ) : (
            <IconButton
              icon={downloaded ? 'checkmark-circle' : 'arrow-down-circle-outline'}
              color={downloaded ? colors.primary : colors.text}
              accessibilityLabel={downloaded ? 'محفوظ على الجهاز — اضغط للحذف' : 'تنزيل للاستماع دون اتصال'}
              onPress={() => (downloaded ? confirmRemove(currentTrack) : download(currentTrack))}
              size={48}
            />
          )}
        </View>

        <View style={styles.artWrap}>
          <PlayerArtwork
            seed={currentTrack.folder_id}
            trackId={currentTrack.id}
            size={artSize}
            playing={isPlaying}
            canNext={canNext}
            canPrevious={canPrevious}
            onNext={skipToNext}
            onPrevious={skipToPrevious}
          />
        </View>

        <View style={styles.titleRow}>
          <View style={styles.titleCol}>
            <Text style={[textStyles.title, { color: colors.text }]} numberOfLines={2} accessibilityRole="header">
              {currentTrack.title}
            </Text>
            {!!meta && (
              <Text style={[textStyles.body, { color: colors.textMuted }]} numberOfLines={1}>
                {meta}
              </Text>
            )}
          </View>
          <IconButton
            icon={isFavourite ? 'heart' : 'heart-outline'}
            tone="soft"
            selected={isFavourite}
            color={colors.primary}
            accessibilityLabel={isFavourite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            onPress={handleFavourite}
            size={48}
          />
        </View>

        <View style={styles.seek}>
          <SeekBar position={position} duration={duration} onSeek={seekTo} />
        </View>

        {/* Transport: kept LTR like most Arabic media apps */}
        <View style={styles.controls}>
          <IconButton icon="play-skip-back" accessibilityLabel="السابق" onPress={skipToPrevious} size={52} iconSize={24} disabled={!canPrevious} />
          <Pressable onPress={skipBackward15} accessibilityRole="button" accessibilityLabel="رجوع ١٥ ثانية" style={styles.seek15} hitSlop={4}>
            <Ionicons name="refresh" size={28} color={colors.text} style={styles.mirror} />
            <Text style={[styles.seek15Text, { color: colors.text }]}>15</Text>
          </Pressable>
          <PressableScale
            onPress={onPlayPause}
            scaleTo={0.94}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            style={[styles.play, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
          >
            {isBuffering ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color={colors.textInverse} style={!isPlaying ? styles.playNudge : undefined} />
            )}
          </PressableScale>
          <Pressable onPress={skipForward15} accessibilityRole="button" accessibilityLabel="تقديم ١٥ ثانية" style={styles.seek15} hitSlop={4}>
            <Ionicons name="refresh" size={28} color={colors.text} />
            <Text style={[styles.seek15Text, { color: colors.text }]}>15</Text>
          </Pressable>
          <IconButton icon="play-skip-forward" accessibilityLabel="التالي" onPress={skipToNext} size={52} iconSize={24} disabled={!canNext} />
        </View>

        <View style={[styles.options, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.7)', borderColor: colors.border }]}>
          <PressableScale onPress={() => setSheet('speed')} style={styles.option} accessibilityRole="button" accessibilityLabel={`سرعة التشغيل ${playbackSpeed}`}>
            <Text style={[textStyles.itemStrong, styles.ltr, { color: playbackSpeed !== 1 ? colors.blueText : colors.text }]}>{playbackSpeed}×</Text>
            <Text style={[textStyles.label, { color: colors.textMuted, fontFamily: textStyles.meta.fontFamily }]}>السرعة</Text>
          </PressableScale>
          <PressableScale
            onPress={() => setSheet('sleep')}
            style={[styles.option, sleepActive && { backgroundColor: colors.blueSoft }]}
            accessibilityRole="button"
            accessibilityLabel="مؤقّت النوم"
          >
            <Ionicons name={sleepActive ? 'moon' : 'moon-outline'} size={20} color={sleepActive ? colors.blueText : colors.text} />
            <Text style={[textStyles.label, { color: sleepActive ? colors.blueText : colors.textMuted, fontFamily: textStyles.meta.fontFamily }]} numberOfLines={1}>
              {sleepText}
            </Text>
          </PressableScale>
          <PressableScale
            onPress={cycleRepeatMode}
            style={[styles.option, repeatMode !== 'off' && { backgroundColor: colors.blueSoft }]}
            accessibilityRole="button"
            accessibilityLabel={REPEAT_LABEL[repeatMode]}
          >
            <Ionicons name="repeat" size={20} color={repeatMode !== 'off' ? colors.blueText : colors.text} />
            <Text style={[textStyles.label, { color: repeatMode !== 'off' ? colors.blueText : colors.textMuted, fontFamily: textStyles.meta.fontFamily }]} numberOfLines={1}>
              {REPEAT_LABEL[repeatMode]}
            </Text>
          </PressableScale>
        </View>
      </View>

      <BottomSheet
        visible={sheet === 'speed'}
        onClose={() => setSheet(null)}
        title="سرعة التشغيل"
        trailing={<Text style={[textStyles.itemStrong, styles.ltr, { color: colors.blueText }]}>{playbackSpeed}×</Text>}
      >
        <View style={styles.speedGrid}>
          {SPEED_OPTIONS.map((sp) => {
            const sel = playbackSpeed === sp;
            return (
              <PressableScale
                key={sp}
                onPress={() => {
                  haptics.selection();
                  setPlaybackSpeed(sp);
                  setSheet(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: sel }}
                style={[styles.speedBtn, { backgroundColor: sel ? colors.primary : colors.surfaceSecondary }]}
              >
                <Text style={[textStyles.itemStrong, styles.ltr, { color: sel ? colors.textInverse : colors.text }]}>{`${sp}×`}</Text>
              </PressableScale>
            );
          })}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'sleep'}
        onClose={() => setSheet(null)}
        title="مؤقّت النوم"
        trailing={
          sleepActive ? (
            <Text style={[textStyles.meta, { color: colors.blueText }]}>
              {sleepTimer === 'end_of_file' ? 'عند نهاية التسجيل' : `يتوقف بعد ${sleepText}`}
            </Text>
          ) : undefined
        }
      >
        {SLEEP_OPTIONS.map((opt) => (
          <SheetOption
            key={String(opt.value)}
            label={opt.label}
            selected={sleepTimer === opt.value}
            onPress={() => {
              haptics.selection();
              setSleepTimer(opt.value);
              setSheet(null);
              if (opt.value !== null) toast.show({ kind: 'info', icon: 'moon-outline', message: `سيتوقف التشغيل ${opt.value === 'end_of_file' ? 'عند نهاية التسجيل' : `بعد ${opt.label}`}` });
            }}
          />
        ))}
      </BottomSheet>

      <ConfirmDialog
        visible={loginPrompt}
        icon="heart-outline"
        title="تسجيل الدخول مطلوب"
        message="سجّل الدخول بحساب Google لحفظ التسجيل في المفضلة ومزامنته بين أجهزتك."
        confirmLabel="حسناً"
        hideCancel
        onConfirm={() => setLoginPrompt(false)}
        onCancel={() => setLoginPrompt(false)}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  sheet: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, elevation: 30, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, overflow: 'hidden' },
  body: { flex: 1, paddingHorizontal: spacing.gutter },
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: spacing.xxs },
  topBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -spacing.xs, minHeight: 56 },
  topCenter: { flex: 1, alignItems: 'center' },
  topAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  artWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 200 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titleCol: { flex: 1, minWidth: 0, gap: 4 },
  seek: { marginTop: spacing.lg },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', direction: 'ltr', marginTop: spacing.sm },
  seek15: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  seek15Text: { position: 'absolute', fontSize: 9, fontFamily: textStyles.overline.fontFamily, marginTop: 2 },
  mirror: { transform: [{ scaleX: -1 }] },
  play: {
    width: 76,
    height: 76,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 8,
  },
  playNudge: { transform: [{ translateX: 2 }] },
  options: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    marginTop: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  option: { flex: 1, minHeight: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4 },
  ltr: { writingDirection: 'ltr' },
  speedGrid: { flexDirection: 'row', gap: spacing.xs, direction: 'ltr', paddingBottom: spacing.xs },
  speedBtn: { flex: 1, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
