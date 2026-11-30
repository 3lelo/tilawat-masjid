import React, { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { floating, motion, radius, spacing } from '../../theme/tokens';
import { Button } from './Button';
import type { IconName } from './IconButton';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  icon?: IconName;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Hide the cancel button (single-action info dialog). */
  hideCancel?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Centered confirmation dialog — replaces the platform Alert for app flows. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  icon,
  confirmLabel,
  cancelLabel = 'إلغاء',
  destructive,
  hideCancel,
  onConfirm,
  onCancel,
}) => {
  const { colors } = useAppTheme();
  const v = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (visible) {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: motion.base, easing: motion.easing, useNativeDriver: true }).start();
    }
  }, [visible, v]);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.center}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onCancel} />
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[
            styles.card,
            floating(colors.shadow),
            {
              backgroundColor: colors.surface,
              opacity: v,
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
            },
          ]}
        >
          {icon && (
            <View
              style={[
                styles.iconBox,
                { backgroundColor: destructive ? colors.dangerSoft : colors.sageSoft },
              ]}
            >
              <Ionicons name={icon} size={22} color={destructive ? colors.dangerText : colors.primary} />
            </View>
          )}
          <Text style={[textStyles.section, { color: colors.text }]}>{title}</Text>
          {message && <Text style={[textStyles.body, { color: colors.textMuted }]}>{message}</Text>}
          <View style={styles.actions}>
            {!hideCancel && (
              <Button label={cancelLabel} variant="secondary" onPress={onCancel} style={styles.action} />
            )}
            <Button
              label={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              onPress={onConfirm}
              style={styles.action}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  action: { flex: 1 },
});
