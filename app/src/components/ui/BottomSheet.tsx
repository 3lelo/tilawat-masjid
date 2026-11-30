import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { motion, radius, spacing } from '../../theme/tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { haptics } from '../../lib/haptics';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** Element rendered at the end of the title row (e.g. current value). */
  trailing?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Modal bottom sheet. Drag down anywhere on it (or tap the scrim) to dismiss;
 * dragging up meets soft resistance. Snaps back if not dragged far enough.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  trailing,
  children,
}) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [mounted, setMounted] = useState(visible);
  const translateY = useState(() => new Animated.Value(height))[0];
  const scrim = useState(() => new Animated.Value(0))[0];
  const closingRef = useRef(false);
  // Mount as soon as it becomes visible (render-time update, no extra effect pass).
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      translateY.setValue(reduced ? 0 : height * 0.5);
      Animated.parallel([
        Animated.timing(scrim, { toValue: 1, duration: motion.base, useNativeDriver: true }),
        reduced
          ? Animated.timing(translateY, { toValue: 0, duration: 0, useNativeDriver: true })
          : Animated.spring(translateY, { toValue: 0, damping: 26, stiffness: 260, mass: 0.9, useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(scrim, { toValue: 0, duration: motion.base, useNativeDriver: true }),
        Animated.timing(translateY, {
          toValue: height * 0.6,
          duration: reduced ? 0 : motion.base,
          easing: motion.easing,
          useNativeDriver: true,
        }),
      ]).start(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // The PanResponder is created once; read the latest onClose through a ref.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    onCloseRef.current();
  };

  // eslint-disable-next-line react-hooks/refs -- handlers run on touch only, never during render
  const pan = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        translateY.setValue(g.dy > 0 ? g.dy : g.dy * 0.2);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.9) {
          haptics.light();
          requestClose();
        } else {
          Animated.spring(translateY, { toValue: 0, damping: 24, stiffness: 300, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  )[0];

  if (!mounted) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={requestClose}
    >
      <View style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: scrim }]}>
          <Pressable style={styles.fill} onPress={requestClose} accessibilityLabel="إغلاق" />
        </Animated.View>

        <Animated.View
          {...pan.panHandlers}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.xs,
              maxHeight: height - insets.top - spacing.xxl,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          {(title || trailing) && (
            <View style={styles.titleRow}>
              <View style={styles.titleCol}>
                {title && <Text style={[textStyles.section, { color: colors.text }]}>{title}</Text>}
                {subtitle && (
                  <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={2}>
                    {subtitle}
                  </Text>
                )}
              </View>
              {trailing}
            </View>
          )}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
};

/** A full-width option row for sheets. */
export const SheetOption: React.FC<{
  label: string;
  onPress: () => void;
  selected?: boolean;
  icon?: React.ReactNode;
  destructive?: boolean;
  description?: string;
}> = ({ label, onPress, selected, icon, destructive, description }) => {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: selected ? colors.sageWash : pressed ? colors.surfaceSecondary : 'transparent' },
      ]}
    >
      {icon}
      <View style={styles.optionText}>
        <Text
          style={[
            selected ? textStyles.itemStrong : textStyles.item,
            { color: destructive ? colors.dangerText : selected ? colors.primary : colors.text },
          ]}
        >
          {label}
        </Text>
        {description && <Text style={[textStyles.meta, { color: colors.textMuted }]}>{description}</Text>}
      </View>
      {selected && <View style={[styles.dot, { backgroundColor: colors.blue }]} />}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  titleCol: { flex: 1, gap: 2 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  optionText: { flex: 1, gap: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
