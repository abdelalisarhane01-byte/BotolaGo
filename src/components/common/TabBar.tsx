import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing } from '../../core/theme';

export interface TabItem<T extends string = string> {
  key: T;
  label: string;
}

export interface TabBarProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeKey: T;
  onSelect: (key: T) => void;
  style?: ViewStyle;
}

export function TabBar<T extends string = string>({
  tabs,
  activeKey,
  onSelect,
  style,
}: TabBarProps<T>) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.container, { borderBottomColor: colors.border, backgroundColor: colors.surface }]}>
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, isActive && { borderBottomWidth: 3, borderBottomColor: colors.primaryAccent }]}
            onPress={() => onSelect(tab.key)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
          >
            <Text style={[styles.label, { color: isActive ? colors.primaryAccent : colors.textSecondary }]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
});
