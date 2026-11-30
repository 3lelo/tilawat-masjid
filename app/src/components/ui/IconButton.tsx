import React from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { radius, sizes } from '../../theme/tokens';
import { PressableScale } from './PressableScale';

export type IconName = keyof typeof Ionicons.glyphMap;

interface IconButtonProps {
  icon: IconName;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel: string;
  /** 'plain' = no fill, 'soft' = pale fill, 'surface' = white chip, 'primary' = filled. */
  tone?: 'plain' | 'soft' | 'surface' | 'primary';
  size?: number;
  iconSize?: number;
  color?: string;
  disabled?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Mirror the glyph (e.g. chevrons) — useful because the app runs in RTL. */
  flip?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onPress,
  onLongPress,
  accessibilityLabel,
  tone = 'plain',
  size = sizes.iconButton,
  iconSize = sizes.icon.md,
  color,
  disabled,
  selected,
  style,
  flip,
}) => {
  const { colors } = useAppTheme();

  const bg =
    tone === 'primary'
      ? colors.primary
      : tone === 'soft'
        ? selected
          ? colors.sageSoft
          : colors.surfaceSecondary
        : tone === 'surface'
          ? colors.surface
          : 'transparent';

  const fg = color ?? (tone === 'primary' ? colors.textInverse : colors.text);

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      hitSlop={Math.max(0, (sizes.touch - size) / 2)}
      scaleTo={0.94}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: tone === 'primary' ? radius.md : radius.md,
          backgroundColor: bg,
          opacity: disabled ? 0.4 : 1,
        },
        tone === 'surface' && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={iconSize}
        color={fg}
        style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
      />
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
