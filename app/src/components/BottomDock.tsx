import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { radius, sizes, spacing } from '../theme/tokens';
import { MiniPlayer } from './MiniPlayer';
import { useToast } from './ui/Toast';
import { haptics } from '../lib/haptics';

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, { active: IconName; idle: IconName }> = {
  HomeTab: { active: 'home', idle: 'home-outline' },
  ReelsTab: { active: 'videocam', idle: 'videocam-outline' },
  FavouritesTab: { active: 'heart', idle: 'heart-outline' },
  AccountTab: { active: 'person', idle: 'person-outline' },
};

/**
 * One persistent bottom unit: the floating mini-player sitting on top of the
 * tab bar. Replaces React Navigation's default tab bar. Respects the gesture /
 * system navigation inset. Under forced RTL the first tab sits on the right.
 */
export const BottomDock: React.FC<BottomTabBarProps> = ({ state, descriptors, navigation, insets }) => {
  const { colors } = useAppTheme();
  const { setBottomOffset } = useToast();
  const bottomPad = Math.max(insets.bottom, spacing.xs);

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      // Toasts float above the whole dock (mini-player + tabs).
      onLayout={(e) => setBottomOffset(e.nativeEvent.layout.height - bottomPad)}
    >
      <MiniPlayer />

      <View
        accessibilityRole="tablist"
        style={[
          styles.tabBar,
          {
            backgroundColor: colors.tabBarBackground,
            borderTopColor: colors.tabBarBorder,
            paddingBottom: bottomPad,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name;
          const icon = ICONS[route.name] ?? { active: 'ellipse', idle: 'ellipse-outline' };
          const color = focused ? colors.tabBarActive : colors.tabBarInactive;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              haptics.selection();
              navigation.navigate(route.name, route.params);
            }
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.pill, focused && { backgroundColor: colors.sageSoft }]}>
                <Ionicons name={focused ? icon.active : icon.idle} size={21} color={color} />
              </View>
              <Text
                style={[
                  textStyles.label,
                  { color, fontFamily: focused ? textStyles.label.fontFamily : textStyles.meta.fontFamily },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xxs,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    minHeight: sizes.tabBar - spacing.xs * 2,
  },
  pill: {
    width: 56,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
