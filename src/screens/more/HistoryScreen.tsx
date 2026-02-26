import React from 'react';
import { View, Text, ScrollView, StyleSheet, FlatList, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import { HISTORY_RECORDS, HISTORY_MILESTONES } from '../../data/mockHistoryData';
import type { MoreStackParamList } from '../../core/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'History'>;

const CARD_WIDTH = Dimensions.get('window').width * 0.75;

export function HistoryScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('history.title')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <LinearGradient colors={[colors.primaryDark, colors.primaryAccent]} style={styles.hero}>
          <Ionicons name="trophy" size={48} color="rgba(255,255,255,0.25)" />
          <View style={styles.heroBadge}>
            <Text style={[styles.heroBadgeText, { color: colors.textWhite }]}>HISTORY</Text>
          </View>
          <Text style={[styles.heroTitle, { color: colors.textWhite }]}>{t('history.heroTitle')}</Text>
          <Text style={styles.heroSubtitle}>{t('history.heroSubtitle')}</Text>
        </LinearGradient>

        {/* Records Carousel */}
        <View style={styles.sectionHeaderWrap}>
          <Ionicons name="football" size={18} color={colors.primaryAccent} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('history.records')}</Text>
        </View>

        <FlatList
          data={HISTORY_RECORDS}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={CARD_WIDTH + spacing.sm}
          decelerationRate="fast"
          contentContainerStyle={styles.carouselContent}
          renderItem={({ item }) => (
            <View style={[styles.recordCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.recordTitle, { color: colors.text }]}>{t(item.titleKey)}</Text>
              <Text style={[styles.recordValue, { color: colors.primaryDark }]}>{item.value}</Text>
              <Text style={[styles.recordTeam, { color: colors.text }]}>{item.team}</Text>
              <Text style={[styles.recordSeason, { color: colors.text }]}>{item.season}</Text>
            </View>
          )}
        />

        {/* Timeline */}
        <View style={styles.sectionHeaderWrap}>
          <Ionicons name="time-outline" size={18} color={colors.primaryAccent} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('history.timeline')}</Text>
        </View>

        {HISTORY_MILESTONES.map((milestone, index) => (
          <View key={milestone.year} style={styles.timelineRow}>
            <View style={styles.timelineDot}>
              <View style={[styles.dot, { backgroundColor: colors.primaryAccent }]} />
              {index < HISTORY_MILESTONES.length - 1 && <View style={[styles.timelineLine, { backgroundColor: colors.borderLight }]} />}
            </View>
            <View style={styles.timelineContent}>
              <Text style={[styles.timelineYear, { color: colors.primaryDark }]}>{milestone.year}</Text>
              <Text style={[styles.timelineEvent, { color: colors.text }]}>{t(milestone.eventKey)}</Text>
            </View>
          </View>
        ))}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingVertical: spacing.xl + spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  heroBadgeText: {
    ...typography.labelSmall,
    letterSpacing: 2,
  },
  heroTitle: {
    ...typography.headlineLarge,
    fontSize: 32,
  },
  heroSubtitle: {
    ...typography.bodySmall,
    color: 'rgba(255,255,255,0.8)',
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  sectionHeaderWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.headlineSmall,
  },
  carouselContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  recordCard: {
    width: CARD_WIDTH,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
  },
  recordTitle: {
    ...typography.label,
    opacity: 0.6,
    fontSize: 13,
    marginBottom: spacing.sm,
  },
  recordValue: {
    ...typography.headlineLarge,
    fontSize: 36,
  },
  recordTeam: {
    ...typography.label,
    marginTop: spacing.xs,
  },
  recordSeason: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: 2,
  },
  timelineRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    minHeight: 72,
  },
  timelineDot: {
    width: 32,
    alignItems: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: spacing.md,
    paddingLeft: spacing.sm,
  },
  timelineYear: {
    ...typography.headline,
    fontSize: 16,
  },
  timelineEvent: {
    ...typography.bodySmall,
    opacity: 0.7,
    marginTop: 2,
    lineHeight: 20,
  },
  bottomSpacer: { height: spacing.xxl },
});
