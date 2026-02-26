import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../context/ThemeContext';
import { LatestStack } from './LatestStack';
import { BotolaStack } from './BotolaStack';
import { FantasyStack } from './FantasyStack';
import { StatsStack } from './StatsStack';
import { MoreStack } from './MoreStack';
import { typography } from './theme';

export type MainTabParamList = {
  Latest: undefined;
  Botola: undefined;
  Fantasy: undefined;
  Stats: undefined;
  More: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabNavigator() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryAccent,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 49,
          paddingBottom: 0,
        },
        tabBarLabelStyle: {
          ...typography.labelSmall,
          textTransform: 'none',
        },
      }}
    >
      <Tab.Screen
        name="Latest"
        component={LatestStack}
        options={{
          tabBarLabel: t('tabs.latest'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'newspaper' : 'newspaper-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Botola"
        component={BotolaStack}
        options={{
          tabBarLabel: t('tabs.botola'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'football' : 'football-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Fantasy"
        component={FantasyStack}
        options={{
          tabBarLabel: t('tabs.fantasy'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'trophy' : 'trophy-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsStack}
        options={{
          tabBarLabel: t('tabs.stats'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'stats-chart' : 'stats-chart-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreStack}
        options={{
          tabBarLabel: t('tabs.more'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal'} size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
