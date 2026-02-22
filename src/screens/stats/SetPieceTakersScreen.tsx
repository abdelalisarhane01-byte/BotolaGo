import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { StatsStackParamList } from '../../core/StatsStack';
import { SET_PIECE_TAKERS } from '../../data/setPieceTakers';

type Props = NativeStackScreenProps<StatsStackParamList, 'SetPieceTakers'>;

type RoleIconName = 'football' | 'resize' | 'flag';

interface RoleRowProps {
  icon: RoleIconName;
  label: string;
  playerName: string;
  iconColor: string;
  textColor: string;
  secondaryColor: string;
  borderColor: string;
  isLast?: boolean;
}

function RoleRow({ icon, label, playerName, iconColor, textColor, secondaryColor, borderColor, isLast }: RoleRowProps) {
  return (
    <View style={[styles.roleRow, !isLast && { borderBottomWidth: 1, borderBottomColor: borderColor }]}>
      <View style={styles.roleLeft}>
        <Ionicons name={icon} size={18} color={iconColor} style={styles.roleIcon} />
        <Text style={[styles.roleLabel, { color: secondaryColor }]}>{label}</Text>
      </View>
      <Text style={[styles.playerName, { color: textColor }]} numberOfLines={1}>
        {playerName}
      </Text>
    </View>
  );
}

export function SetPieceTakersScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('stats.setPieceTakers')} showBack onBack={() => navigation.goBack()} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {SET_PIECE_TAKERS.map((team) => (
          <View
            key={team.teamId}
            style={[styles.teamCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}
          >
            {/* Team header */}
            <View style={styles.teamHeader}>
              <View style={[styles.shortNameBadge, { backgroundColor: colors.primaryAccent }]}>
                <Text style={[styles.shortNameText, { color: colors.textWhite }]}>
                  {team.teamShortName}
                </Text>
              </View>
              <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>
                {team.teamName}
              </Text>
            </View>

            {/* Role rows */}
            <View style={styles.rolesContainer}>
              <RoleRow
                icon="football"
                label={t('stats.penalties')}
                playerName={team.penalties}
                iconColor={colors.error}
                textColor={colors.text}
                secondaryColor={colors.textSecondary}
                borderColor={colors.borderLight}
              />
              <RoleRow
                icon="resize"
                label={t('stats.freeKicks')}
                playerName={team.freeKicks}
                iconColor={colors.primaryAccent}
                textColor={colors.text}
                secondaryColor={colors.textSecondary}
                borderColor={colors.borderLight}
              />
              <RoleRow
                icon="flag"
                label={t('stats.cornersLeft')}
                playerName={team.cornersLeft}
                iconColor={colors.success}
                textColor={colors.text}
                secondaryColor={colors.textSecondary}
                borderColor={colors.borderLight}
              />
              <RoleRow
                icon="flag"
                label={t('stats.cornersRight')}
                playerName={team.cornersRight}
                iconColor={colors.warning}
                textColor={colors.text}
                secondaryColor={colors.textSecondary}
                borderColor={colors.borderLight}
                isLast
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  teamCard: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  teamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  shortNameBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  shortNameText: {
    ...typography.labelSmall,
    letterSpacing: 1,
  },
  teamName: {
    ...typography.label,
    flex: 1,
  },
  rolesContainer: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
  },
  roleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  roleIcon: {
    width: 24,
    textAlign: 'center',
  },
  roleLabel: {
    ...typography.bodySmall,
    marginLeft: spacing.sm,
    width: 100,
  },
  playerName: {
    ...typography.label,
    flex: 1,
    textAlign: 'right',
  },
});
