import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatsScreen } from '../screens/stats/StatsScreen';
import { MOTMScreen } from '../screens/stats/MOTMScreen';
import { TransfersScreen } from '../screens/stats/TransfersScreen';
import { RatingsScreen } from '../screens/stats/RatingsScreen';
import { TeamOfTheWeekScreen } from '../screens/stats/TeamOfTheWeekScreen';

export type StatsStackParamList = {
  StatsHub: undefined;
  MOTM: undefined;
  Transfers: undefined;
  Ratings: undefined;
  TeamOfTheWeek: undefined;
};

const Stack = createNativeStackNavigator<StatsStackParamList>();

export function StatsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="StatsHub" component={StatsScreen} />
      <Stack.Screen name="MOTM" component={MOTMScreen} />
      <Stack.Screen name="Transfers" component={TransfersScreen} />
      <Stack.Screen name="Ratings" component={RatingsScreen} />
      <Stack.Screen name="TeamOfTheWeek" component={TeamOfTheWeekScreen} />
    </Stack.Navigator>
  );
}
