import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { FantasyScreen } from '../screens/fantasy/FantasyScreen';
import { CreateTeamScreen } from '../screens/fantasy/CreateTeamScreen';
import { FixtureDifficultyScreen } from '../screens/fantasy/FixtureDifficultyScreen';
import { TransferScreen } from '../screens/fantasy/TransferScreen';
import { ChipsScreen } from '../screens/fantasy/ChipsScreen';
import { LeaderboardScreen } from '../screens/fantasy/LeaderboardScreen';
import { PointsScreen } from '../screens/fantasy/PointsScreen';
import { PlayerPickerScreen } from '../screens/fantasy/PlayerPickerScreen';
import { LeaguesScreen } from '../screens/fantasy/LeaguesScreen';
import { CreateLeagueScreen } from '../screens/fantasy/CreateLeagueScreen';
import { TeamNameScreen } from '../screens/fantasy/TeamNameScreen';
import { HelpRulesScreen } from '../screens/shared/HelpRulesScreen';
import { PlayerDetailScreen } from '../screens/fantasy/PlayerDetailScreen';
import { TransferMarketScreen } from '../screens/fantasy/TransferMarketScreen';
import { GameweekHistoryScreen } from '../screens/fantasy/GameweekHistoryScreen';
import { HeadToHeadScreen } from '../screens/fantasy/HeadToHeadScreen';
import { LeagueDetailScreen } from '../screens/fantasy/LeagueDetailScreen';

export type FantasyStackParamList = {
  FantasyHub: undefined;
  CreateTeam: undefined;
  FixtureDifficulty: undefined;
  Transfers: undefined;
  Chips: undefined;
  Points: undefined;
  Leaderboard: undefined;
  PlayerPicker: { position?: string; selectedIds?: string[] } | undefined;
  Leagues: undefined;
  CreateLeague: undefined;
  TeamName: undefined;
  HelpRules: undefined;
  PlayerDetail: { playerId: number };
  TransferMarket: undefined;
  GameweekHistory: { gameweek?: number } | undefined;
  HeadToHead: { opponentId: string };
  LeagueDetail: { leagueId: string };
};

const Stack = createNativeStackNavigator<FantasyStackParamList>();

export function FantasyStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="FantasyHub" component={FantasyScreen} />
      <Stack.Screen name="CreateTeam" component={CreateTeamScreen} />
      <Stack.Screen name="FixtureDifficulty" component={FixtureDifficultyScreen} />
      <Stack.Screen name="Transfers" component={TransferScreen} />
      <Stack.Screen name="Chips" component={ChipsScreen} />
      <Stack.Screen name="Points" component={PointsScreen} />
      <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
      <Stack.Screen name="PlayerPicker" component={PlayerPickerScreen} />
      <Stack.Screen name="Leagues" component={LeaguesScreen} />
      <Stack.Screen name="CreateLeague" component={CreateLeagueScreen} />
      <Stack.Screen name="TeamName" component={TeamNameScreen} />
      <Stack.Screen name="HelpRules" component={HelpRulesScreen} />
      <Stack.Screen name="PlayerDetail" component={PlayerDetailScreen} />
      <Stack.Screen name="TransferMarket" component={TransferMarketScreen} />
      <Stack.Screen name="GameweekHistory" component={GameweekHistoryScreen} />
      <Stack.Screen name="HeadToHead" component={HeadToHeadScreen} />
      <Stack.Screen name="LeagueDetail" component={LeagueDetailScreen} />
    </Stack.Navigator>
  );
}
