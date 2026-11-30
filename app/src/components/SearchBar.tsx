import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { textStyles } from '../theme/typography';
import { radius, spacing } from '../theme/tokens';

interface SearchBarProps {
  placeholder?: string;
  initialValue?: string;
  onSearch: (query: string) => void;
  debounceMs?: number;
  autoFocus?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  placeholder = 'ابحث عن سورة، تلاوة، أو قارئ...',
  initialValue = '',
  onSearch,
  debounceMs = 300,
  autoFocus,
}) => {
  const { colors } = useAppTheme();
  const [text, setText] = useState(initialValue);
  const [focused, setFocused] = useState(false);
  const onSearchRef = useRef(onSearch);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    const handler = setTimeout(() => onSearchRef.current(text), debounceMs);
    return () => clearTimeout(handler);
  }, [text, debounceMs]);

  const handleClear = () => {
    setText('');
    onSearch('');
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: focused ? colors.primaryLight : colors.border,
          borderWidth: focused ? 1.5 : StyleSheet.hairlineWidth,
        },
      ]}
    >
      <Ionicons name="search" size={20} color={focused ? colors.primary : colors.textMuted} />
      <TextInput
        style={[textStyles.item, styles.input, { color: colors.text }]}
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        returnKeyType="search"
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={placeholder}
        autoCorrect={false}
      />
      {text.length > 0 && (
        <Pressable
          onPress={handleClear}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="مسح البحث"
          style={[styles.clear, { backgroundColor: colors.surfaceSecondary }]}
        >
          <Ionicons name="close" size={14} color={colors.textMuted} />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    height: 52,
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 16,
  },
  clear: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
