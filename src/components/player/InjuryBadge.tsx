import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SidelinedEntry } from '../../hooks/useSidelined';

interface Props {
  entry: SidelinedEntry;
  size?: number;
}

const TYPE_CONFIG: Record<string, { color: string; label: string }> = {
  injury: { color: '#EF4444', label: 'injured' },
  suspension: { color: '#F59E0B', label: 'suspended' },
  other: { color: '#FBBF24', label: 'doubtful' },
};

export function InjuryBadge({ entry, size = 14 }: Props) {
  const { t } = useTranslation();
  const config = TYPE_CONFIG[entry.type] || TYPE_CONFIG.other;

  const handlePress = () => {
    const endInfo = entry.endDate
      ? `Expected return: ${entry.endDate}`
      : 'Return date unknown';
    Alert.alert(
      t(`players.${config.label}`),
      `${entry.category}\n${endInfo}`,
    );
  };

  return (
    <TouchableOpacity onPress={handlePress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
      <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: config.color }]} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  badge: {},
});
