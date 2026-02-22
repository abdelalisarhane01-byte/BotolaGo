import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useOffline } from '../../context/OfflineContext';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing } from '../../core/theme';

export function OfflineBanner() {
  const { isOffline } = useOffline();
  const { colors } = useAppTheme();
  const { t } = useTranslation();

  if (!isOffline) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.warning }]}>
      <Ionicons name="cloud-offline-outline" size={16} color="#FFF" />
      <Text style={styles.text}>{t('latest.offline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  text: {
    ...typography.labelSmall,
    color: '#FFF',
    textTransform: 'none',
    fontSize: 12,
  },
});
