import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';

export interface MonthColumn {
  key: string;
  /** Short label under the bar (month number). */
  short: string;
  /** Full accessible label, e.g. "مارس 2025، 24 تسجيلاً". */
  label: string;
  count: number;
  /** Index of the matching list section, or -1 when the month is empty. */
  sectionIndex: number;
}

interface MonthStripProps {
  columns: MonthColumn[];
  activeSection: number;
  onSelect: (sectionIndex: number) => void;
}

/**
 * Month density chart for year archives: one column per month, bar height =
 * number of recordings. Shows at a glance where the content is and jumps to
 * that month. Empty months are visible but disabled.
 */
export const MonthStrip: React.FC<MonthStripProps> = ({ columns, activeSection, onSelect }) => {
  const { colors } = useAppTheme();
  const max = Math.max(1, ...columns.map((c) => c.count));

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessibilityRole="tablist"
      accessibilityLabel="أشهر السنة"
    >
      {columns.map((c) => {
        const selected = c.sectionIndex >= 0 && c.sectionIndex === activeSection;
        const empty = c.count === 0;
        const h = empty ? 4 : Math.round(6 + (c.count / max) * 46);
        return (
          <Pressable
            key={c.key}
            disabled={empty}
            onPress={() => onSelect(c.sectionIndex)}
            accessibilityRole="tab"
            accessibilityLabel={c.label}
            accessibilityState={{ selected, disabled: empty }}
            style={styles.col}
            hitSlop={{ top: 8, bottom: 8 }}
          >
            <Text style={[styles.count, { color: selected ? colors.blueText : colors.textFaint }]} numberOfLines={1}>
              {empty ? '' : c.count}
            </Text>
            <View
              style={[
                styles.bar,
                {
                  height: h,
                  backgroundColor: selected ? colors.blue : empty ? colors.borderLight : colors.sageSoft,
                },
                !empty && !selected && { backgroundColor: colors.primaryLight, opacity: 0.45 },
              ]}
            />
            <View style={[styles.num, selected && { backgroundColor: colors.primary }]}>
              <Text
                style={[
                  textStyles.label,
                  {
                    color: selected ? colors.textInverse : empty ? colors.textFaint : colors.text,
                    fontFamily: selected ? textStyles.label.fontFamily : textStyles.meta.fontFamily,
                  },
                ]}
              >
                {c.short}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: radius.xxl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
    gap: 2,
  },
  col: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', gap: 6, minHeight: 96 },
  count: { fontSize: 10, lineHeight: 12, fontVariant: ['tabular-nums'] },
  bar: { width: 12, borderRadius: 6 },
  num: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
