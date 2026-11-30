import React from 'react';
import { Text, StyleSheet, StyleProp, ViewStyle, ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { textStyles } from '../../theme/typography';
import { radius, spacing, sizes } from '../../theme/tokens';
import { PressableScale } from './PressableScale';
import type { IconName } from './IconButton';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Buttons: 14 radius (not pills), 48 tall, medium weight label. */
export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  compact,
  style,
  accessibilityLabel,
}) => {
  const { colors } = useAppTheme();

  const palette = {
    primary: { bg: colors.primary, fg: colors.textInverse },
    secondary: { bg: colors.sageSoft, fg: colors.text },
    tertiary: { bg: 'transparent', fg: colors.primary },
    destructive: { bg: colors.danger, fg: '#FFFFFF' },
  }[variant];

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        styles.base,
        {
          backgroundColor: palette.bg,
          height: compact ? 40 : sizes.touch,
          paddingHorizontal: variant === 'tertiary' ? spacing.sm : compact ? spacing.md : spacing.gutter,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <View style={styles.inner}>
          {icon && <Ionicons name={icon} size={18} color={palette.fg} />}
          <Text style={[textStyles.itemStrong, { color: palette.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
