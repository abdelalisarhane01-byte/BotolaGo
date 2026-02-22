import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { colors, typography, spacing } from '../../core/theme';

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
  return (
    <View style={[styles.container, style]}>
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, isActive && styles.tabActive]}
            onPress={() => onSelect(tab.key)}
            activeOpacity={0.8}
          >
            <Text style={[styles.label, isActive && styles.labelActive]}>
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
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.surfaceWhite,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    borderBottomWidth: 3,
    borderBottomColor: colors.primaryAccent,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
    opacity: 0.7,
  },
  labelActive: {
    opacity: 1,
    color: colors.primaryAccent,
    fontWeight: '700',
  },
});
