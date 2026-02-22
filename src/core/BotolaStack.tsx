import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BotolaScreen } from '../screens/league/BotolaScreen';
import { FixturesScreen } from '../screens/league/FixturesScreen';
import { ResultsScreen } from '../screens/league/ResultsScreen';
import { MatchDetailScreen } from '../screens/league/MatchDetailScreen';
import { TablesScreen } from '../screens/league/TablesScreen';
import { PlayerProfileScreen } from '../screens/players/PlayerProfileScreen';
import { PlayerSearchScreen } from '../screens/players/PlayerSearchScreen';
import { PlayerComparisonScreen } from '../screens/players/PlayerComparisonScreen';

export type BotolaStackParamList = {
  BotolaHub: undefined;
  Fixtures: undefined;
  Results: undefined;
  MatchDetail: { matchId: string };
  Tables: undefined;
  PlayerProfile: { playerId: string };
  PlayerSearch: undefined;
  PlayerComparison: undefined;
};

const Stack = createNativeStackNavigator<BotolaStackParamList>();

export function BotolaStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="BotolaHub" component={BotolaScreen} />
      <Stack.Screen name="Fixtures" component={FixturesScreen} />
      <Stack.Screen name="Results" component={ResultsScreen} />
      <Stack.Screen name="MatchDetail" component={MatchDetailScreen} />
      <Stack.Screen name="Tables" component={TablesScreen} />
      <Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} />
      <Stack.Screen name="PlayerSearch" component={PlayerSearchScreen} />
      <Stack.Screen name="PlayerComparison" component={PlayerComparisonScreen} />
    </Stack.Navigator>
  );
}
