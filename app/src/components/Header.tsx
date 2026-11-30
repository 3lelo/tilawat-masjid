import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { sizes, spacing } from '../theme/tokens';
import { IconButton, IconName } from './ui/IconButton';

export interface Crumb {
  label: string;
  onPress?: () => void;
}

interface HeaderProps {
  title?: string;
  subtitle?: string;
  /** Small label above a large title. */
  eyebrow?: string;
  /** Large page title (root screens). Compact bar otherwise. */
  large?: boolean;
  showBack?: boolean;
  onBack?: () => void;
  breadcrumbs?: Crumb[];
  /** Legacy single trailing action. */
  rightAction?: { icon: IconName; onPress: () => void; label?: string };
  /** Trailing actions (rendered at the end side). */
  actions?: React.ReactNode;
  /** No background — for screens with their own hero wash. */
  transparent?: boolean;
}

/**
 * App bar. Owns the top safe-area inset so no screen content touches the
 * status bar. Under the app's forced RTL the back button sits on the right
 * and points right.
 */
export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  eyebrow,
  large = false,
  showBack = false,
  onBack,
  breadcrumbs,
  rightAction,
  actions,
  transparent = false,
}) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const trailing = (
    <View style={styles.actions}>
      {actions}
      {rightAction && (
        <IconButton
          icon={rightAction.icon}
          onPress={rightAction.onPress}
          accessibilityLabel={rightAction.label ?? 'إجراء'}
          tone="surface"
        />
      )}
    </View>
  );

  const backButton = showBack ? (
    <IconButton icon="chevron-forward" onPress={onBack} accessibilityLabel="رجوع" size={sizes.touch} />
  ) : null;

  const background = transparent ? 'transparent' : colors.background;

  if (large) {
    return (
      <View style={[styles.largeWrap, { paddingTop: insets.top + spacing.sm, backgroundColor: background }]}>
        <View style={styles.largeRow}>
          {backButton}
          <View style={styles.largeTitleCol}>
            {!!eyebrow && <Text style={[textStyles.meta, { color: colors.textMuted }]}>{eyebrow}</Text>}
            {!!title && (
              <Text style={[textStyles.pageTitle, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
                {title}
              </Text>
            )}
            {!!subtitle && (
              <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
          {trailing}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.bar, { paddingTop: insets.top + spacing.xxs, backgroundColor: background }]}>
      <View style={styles.barRow}>
        {backButton ?? <View style={styles.startSpacer} />}
        <View style={styles.center}>
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.crumbs}
              accessibilityRole="menubar"
            >
              {breadcrumbs.map((c, i) => {
                const last = i === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${c.label}-${i}`}>
                    <Pressable
                      onPress={c.onPress}
                      disabled={!c.onPress || last}
                      hitSlop={8}
                      accessibilityRole={c.onPress && !last ? 'link' : 'text'}
                    >
                      <Text
                        style={[
                          textStyles.meta,
                          { color: last ? colors.textMuted : colors.primary, fontSize: 13 },
                        ]}
                        numberOfLines={1}
                      >
                        {c.label}
                      </Text>
                    </Pressable>
                    {!last && <Ionicons name="chevron-back" size={12} color={colors.textFaint} />}
                  </React.Fragment>
                );
              })}
            </ScrollView>
          ) : (
            <>
              {!!title && (
                <Text style={[textStyles.section, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
                  {title}
                </Text>
              )}
              {!!subtitle && (
                <Text style={[textStyles.meta, { color: colors.textMuted }]} numberOfLines={1}>
                  {subtitle}
                </Text>
              )}
            </>
          )}
        </View>
        {trailing}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: spacing.xs,
  },
  barRow: {
    minHeight: sizes.appBar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  startSpacer: { width: spacing.sm },
  center: { flex: 1, minWidth: 0, justifyContent: 'center' },
  crumbs: { alignItems: 'center', gap: 6, paddingVertical: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  largeWrap: {
    paddingStart: spacing.gutter,
    paddingEnd: spacing.sm,
    paddingBottom: spacing.xs,
  },
  largeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  largeTitleCol: { flex: 1, minWidth: 0 },
});
