import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, LayoutChangeEvent } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { formatDuration } from '../../lib/formatters';
import { haptics } from '../../lib/haptics';

interface SeekBarProps {
  position: number;
  duration: number;
  onSeek: (seconds: number) => void;
}

/**
 * Tap anywhere on the track to seek; press-and-drag the thumb for precise
 * scrubbing. It claims the touch immediately and refuses to hand it over, so
 * the player's swipe-down never fires mid-scrub. Laid out LTR (time flows
 * left → right, like the transport controls).
 */
export const SeekBar: React.FC<SeekBarProps> = ({ position, duration, onSeek }) => {
  const { colors } = useAppTheme();
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const geometry = useRef({ x: 0, w: 1 });
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  // The PanResponder is created once; it reads the latest props via refs.
  const durationRef = useRef(duration);
  const onSeekRef = useRef(onSeek);
  useEffect(() => {
    durationRef.current = duration;
    onSeekRef.current = onSeek;
  }, [duration, onSeek]);

  const ratioFromPageX = (pageX: number) => {
    const { x, w } = geometry.current;
    return Math.max(0, Math.min(1, (pageX - x) / w));
  };

  const measure = () =>
    trackRef.current?.measureInWindow((x: number, _y: number, w: number) => {
      if (w > 0) geometry.current = { x, w };
    });

  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const pan = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => durationRef.current > 0,
      onMoveShouldSetPanResponder: () => durationRef.current > 0,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        haptics.selection();
        setDragRatio(ratioFromPageX(e.nativeEvent.pageX));
      },
      onPanResponderMove: (e) => setDragRatio(ratioFromPageX(e.nativeEvent.pageX)),
      onPanResponderRelease: (e) => {
        const r = ratioFromPageX(e.nativeEvent.pageX);
        onSeekRef.current(r * durationRef.current);
        setDragRatio(null);
      },
      onPanResponderTerminate: () => setDragRatio(null),
    })
  )[0];

  const live = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  const ratio = dragRatio ?? live;
  const shownPos = dragRatio !== null ? dragRatio * duration : position;
  const dragging = dragRatio !== null;

  return (
    <View>
      <View
        ref={trackRef}
        onLayout={(_e: LayoutChangeEvent) => measure()}
        {...pan.panHandlers}
        style={styles.hit}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="موضع التشغيل"
        accessibilityValue={{ text: `${formatDuration(position)} من ${formatDuration(duration)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') onSeek(Math.min(duration, position + 15));
          if (e.nativeEvent.actionName === 'decrement') onSeek(Math.max(0, position - 15));
        }}
        onTouchStart={measure}
      >
        <View style={[styles.track, { backgroundColor: colors.border, height: dragging ? 6 : 4 }]}>
          <View style={[styles.fill, { backgroundColor: colors.blue, width: `${ratio * 100}%` }]} />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: `${ratio * 100}%`,
              borderColor: colors.blue,
              backgroundColor: colors.surface,
              transform: [{ scale: dragging ? 1.35 : 1 }],
            },
          ]}
        />
      </View>
      <View style={styles.times}>
        <Text style={[textStyles.duration, { color: dragging ? colors.blueText : colors.textMuted }]}>
          {formatDuration(shownPos)}
        </Text>
        <Text style={[textStyles.duration, { color: colors.textMuted }]}>
          -{formatDuration(Math.max(0, duration - shownPos))}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  hit: { height: 36, justifyContent: 'center', direction: 'ltr' },
  track: { borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    borderWidth: 3,
  },
  times: { flexDirection: 'row', justifyContent: 'space-between', direction: 'ltr' },
});
