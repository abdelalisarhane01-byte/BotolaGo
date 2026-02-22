import React from 'react';
import { View, Text, SectionList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { TeamLogo } from '../../components/league/TeamLogo';
import { TransferRow } from '../../components/stats/TransferRow';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useAllTransfers } from '../../hooks/useFootballData';

export function TransfersScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const navigation = useNavigation();
  const { groups, loading, error } = useAllTransfers();

  const sections = groups.map((g) => ({
    title: g.team.name,
    team: g.team,
    data: g.transfers,
  }));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('stats.transfers')} subtitle={t('stats.transfersSubtitle')} showBack onBack={() => navigation.goBack()} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('stats.loadingTransfers')}</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      ) : sections.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, { color: colors.text }]}>{t('stats.noTransfers')}</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <View style={[styles.clubBanner, { backgroundColor: section.team.color }]}>
              <TeamLogo team={section.team} size={26} />
              <Text style={[styles.clubName, { color: colors.textWhite }]}>{section.team.name}</Text>
            </View>
          )}
          renderItem={({ item }) => <TransferRow transfer={item} />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: spacing.md,
  },
  errorText: { ...typography.body },
  emptyText: { ...typography.body, opacity: 0.5 },
  clubBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  clubName: {
    ...typography.label,
    fontSize: 15,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
});
